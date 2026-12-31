'use server';

/**
 * Name claim API route.
 *
 * Creates or revokes a profile_name_claim linking an authenticated account
 * to a student name candidate. Claims are always self_claimed_unverified.
 * Client cannot set status to verified.
 */

import { NextResponse } from 'next/server';
import { checkRateLimit, clientKeyFromHeaders } from '@/lib/auth/rate-limit';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import { getAuthenticatedUser } from '@/lib/supabase/server';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: NO_STORE });
  }

  const serviceClient = createServiceRoleClient();
  if (!serviceClient) {
    return NextResponse.json({ error: 'serviceUnavailable' }, { status: 503, headers: NO_STORE });
  }

  const { data: claims, error } = await serviceClient
    .from('profile_name_claims')
    .select(`
      id, candidate_id, claim_status, created_at, revoked_at,
      student_name_candidates (
        id, display_name, normalized_full_name, programme_family_id,
        academic_level_id, cohort_context, group_context, candidate_status
      )
    `)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: 'queryFailed', message: error.message }, { status: 500, headers: NO_STORE });
  }

  return NextResponse.json({ claims: claims ?? [], count: (claims ?? []).length }, { headers: NO_STORE });
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: NO_STORE });
  }

  const rateKey = `name-claim:${clientKeyFromHeaders(await new Headers(request.headers))}`;
  const limited = checkRateLimit(rateKey, 5, 60_000);
  if (!limited.allowed) {
    return NextResponse.json(
      { error: 'rateLimited', retryAfterSeconds: limited.retryAfterSeconds },
      { status: 429, headers: NO_STORE },
    );
  }

  let body: { candidateId?: string; action?: 'claim' | 'revoke' };
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: 'invalidJson' }, { status: 400, headers: NO_STORE });
  }

  const candidateId = body.candidateId;
  const action = body.action ?? 'claim';

  if (!candidateId || typeof candidateId !== 'string') {
    return NextResponse.json({ error: 'candidateIdRequired' }, { status: 400, headers: NO_STORE });
  }

  if (action !== 'claim' && action !== 'revoke') {
    return NextResponse.json({ error: 'invalidAction' }, { status: 400, headers: NO_STORE });
  }

  const serviceClient = createServiceRoleClient();
  if (!serviceClient) {
    return NextResponse.json({ error: 'serviceUnavailable' }, { status: 503, headers: NO_STORE });
  }

  // Verify the candidate exists.
  const { data: candidate, error: candidateError } = await serviceClient
    .from('student_name_candidates')
    .select('id, candidate_status')
    .eq('id', candidateId)
    .single();

  if (candidateError || !candidate) {
    return NextResponse.json({ error: 'candidateNotFound' }, { status: 404, headers: NO_STORE });
  }
  if (action === 'claim' && candidate.candidate_status !== 'available') {
    return NextResponse.json({ error: 'candidateUnavailable' }, { status: 409, headers: NO_STORE });
  }

  try {
    if (action === 'claim') {
      const { data, error } = await serviceClient
        .from('profile_name_claims')
        .insert({
          user_id: user.id,
          candidate_id: candidateId,
          claim_status: 'self_claimed_unverified',
        })
        .select()
        .single();

      if (error) {
        // Duplicate claim (same user, same candidate) is not an error.
        if (error.code === '23505') {
          return NextResponse.json({ error: 'alreadyClaimed' }, { status: 409, headers: NO_STORE });
        }
        return NextResponse.json({ error: 'claimFailed', message: error.message }, { status: 500, headers: NO_STORE });
      }

      return NextResponse.json({ claim: data }, { headers: NO_STORE });
    }

    // Revoke
    const { error } = await serviceClient
      .from('profile_name_claims')
      .update({ revoked_at: new Date().toISOString() })
      .eq('user_id', user.id)
      .eq('candidate_id', candidateId)
      .eq('revoked_at', null);

    if (error) {
      return NextResponse.json({ error: 'revokeFailed', message: error.message }, { status: 500, headers: NO_STORE });
    }

    return NextResponse.json({ message: 'revoked' }, { headers: NO_STORE });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: 'claimFailed', message },
      { status: 500, headers: NO_STORE },
    );
  }
}
