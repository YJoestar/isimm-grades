/**
 * Name selection API route.
 *
 * Reads or updates the ONE active self-claimed (unverified) candidate selection
 * for the authenticated (possibly anonymous) session. Decoupled from
 * NAME_CLAIM_ENABLED so name-only entry works independently of legacy flags.
 * All writes go through SECURITY DEFINER RPCs keyed on auth.uid() only.
 */

import { NextResponse } from 'next/server';
import { checkRateLimit, clientKeyFromHeaders } from '@/lib/auth/rate-limit';
import { createServerSupabaseClient, getAuthenticatedUser } from '@/lib/supabase/server';
import { isValidUuid } from '@/lib/auth/name-login';
import { getMySelectedCandidate } from '@/lib/auth/name-candidates';
import { isSameOriginRequest } from '@/lib/auth/csrf';

const BASE_HEADERS = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};

function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { ...BASE_HEADERS, ...extraHeaders } });
}

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return json({ error: 'unauthenticated' }, 401);
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    const requestId = crypto.randomUUID();
    return json({ error: 'selectionUnavailable', requestId }, 503);
  }

  const result = await getMySelectedCandidate(supabase);
  if (!result.ok) {
    const requestId = crypto.randomUUID();
    console.error('Selected candidate read failed', { requestId });
    return json({ error: 'selectionUnavailable', requestId }, 503);
  }

  return json({ selection: result.selection }, 200);
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return json({ error: 'forbidden' }, 403);
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return json({ error: 'unauthenticated' }, 401);
  }

  const rateKey = `name-claim:${clientKeyFromHeaders(request.headers)}`;
  const limited = checkRateLimit(rateKey, 5, 60_000);
  if (!limited.allowed) {
    return json(
      { error: 'rateLimited', retryAfterSeconds: limited.retryAfterSeconds },
      429,
      { 'Retry-After': String(limited.retryAfterSeconds) },
    );
  }

  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return json({ error: 'invalidJson' }, 400);
  }

  const body: Record<string, unknown> =
    parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};

  const action = body.action ?? 'claim';
  if (action !== 'claim' && action !== 'revoke' && action !== 'clear') {
    return json({ error: 'invalidAction' }, 400);
  }

  // Never read user_id / userId from body: the RPC derives identity from auth.uid().
  const candidateId = body.candidateId;
  if (action === 'claim' && (typeof candidateId !== 'string' || !isValidUuid(candidateId))) {
    return json({ error: 'candidateIdRequired' }, 400);
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    const requestId = crypto.randomUUID();
    return json({ error: 'serviceUnavailable', requestId }, 503);
  }

  const { error } =
    action === 'claim'
      ? await supabase.rpc('select_name_candidate', { p_candidate_id: candidateId })
      : await supabase.rpc('clear_name_candidate_selection');

  if (error) {
    const code =
      typeof (error as { code?: unknown }).code === 'string'
        ? String((error as { code?: unknown }).code)
        : '';
    if (code === 'P0002') return json({ error: 'candidateUnavailable' }, 409);
    if (code === '28000') return json({ error: 'unauthenticated' }, 401);

    const requestId = crypto.randomUUID();
    // Log correlation ID and SQLSTATE code only — never raw SQL/Auth messages.
    console.error('Name selection RPC failed', { requestId, code: code || 'unknown' });
    return json(
      { error: action === 'claim' ? 'claimFailed' : 'revokeFailed', requestId },
      500,
    );
  }

  const selectionResult = await getMySelectedCandidate(supabase);
  if (!selectionResult.ok) {
    return json({ selection: null, selectionReloadFailed: true }, 200);
  }

  return json({ selection: selectionResult.selection }, 200);
}
