/**
 * Name search API route.
 *
 * Bounded, server-rate-limited suggestions for name-only sign-in. Decoupled
 * from feature flags so name-only entry always works. Returns ONLY safe
 * disambiguation context — never grades, CIN, matricule, source_row_count or
 * normalized_full_name.
 */

import { NextResponse } from 'next/server';
import { checkRateLimit, clientKeyFromHeaders } from '@/lib/auth/rate-limit';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import { getNameSearchConfig } from '@/lib/auth/name-login';
import { searchNameCandidates } from '@/lib/auth/name-candidates';

const BASE_HEADERS = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};

function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { ...BASE_HEADERS, ...extraHeaders } });
}

export async function GET(request: Request) {
  const config = getNameSearchConfig();
  const q = (new URL(request.url).searchParams.get('q') ?? '').trim();

  // Validate query bounds BEFORE consuming rate-limit budget.
  if (q.length < config.minLength) {
    return json({ error: 'queryTooShort', minimum: config.minLength }, 400);
  }
  if (q.length > config.maxLength) {
    return json({ error: 'queryTooLong', maximum: config.maxLength }, 400);
  }

  const rateKey = `name-search:${clientKeyFromHeaders(request.headers)}`;
  const limited = checkRateLimit(rateKey, config.rateLimitPerMinute, 60_000);
  if (!limited.allowed) {
    return json(
      { error: 'rateLimited', retryAfterSeconds: limited.retryAfterSeconds },
      429,
      { 'Retry-After': String(limited.retryAfterSeconds) },
    );
  }

  const serviceClient = createServiceRoleClient();
  if (!serviceClient) {
    return json({ error: 'serviceUnavailable' }, 503);
  }

  const result = await searchNameCandidates(serviceClient, q, config);
  if (!result.ok) {
    const requestId = crypto.randomUUID();
    // Static log only: never log raw query strings, names or SQL error text.
    console.error('Name candidate search query failed', { requestId });
    return json({ error: 'queryFailed', requestId }, 500);
  }

  return json({ candidates: result.candidates }, 200);
}
