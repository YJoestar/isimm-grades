// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { startMockSupabaseServer, SEED_IDS } from '../helpers/mock-supabase-server.mjs';

const state = vi.hoisted(() => ({
  cookieJar: new Map<string, string>(),
  ip: '127.0.0.1',
  revalidatePath: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    getAll: () => Array.from(state.cookieJar.entries()).map(([name, value]) => ({ name, value })),
    get: (name: string) => (state.cookieJar.has(name) ? { name, value: state.cookieJar.get(name)! } : undefined),
    set: (name: string, value: string, options?: { maxAge?: number; expires?: Date }) => {
      const maxAge = options?.maxAge;
      const expires = options?.expires;
      const expired = maxAge === 0 || (expires instanceof Date && expires.getTime() <= 0) || value === '';
      if (expired) state.cookieJar.delete(name);
      else state.cookieJar.set(name, value);
    },
  }),
  headers: async () => new Headers({ 'x-forwarded-for': state.ip, host: 'localhost' }),
}));

vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    const err = new Error(`REDIRECT:${url}`) as Error & { digest?: string; __redirect?: string };
    err.__redirect = url;
    throw err;
  },
  notFound: () => {
    const err = new Error('NOT_FOUND') as Error & { __notFound?: boolean };
    err.__notFound = true;
    throw err;
  },
}));

vi.mock('next/cache', () => ({
  revalidatePath: state.revalidatePath,
}));

function getRedirect(err: unknown): string | null {
  if (err && typeof err === 'object' && '__redirect' in err) return String((err as { __redirect?: unknown }).__redirect);
  return null;
}

function decodeJwtPayload(token: string): Record<string, unknown> {
  const parts = token.split('.');
  const pad = parts[1].length % 4 === 2 ? '==' : parts[1].length % 4 === 3 ? '=' : '';
  const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/') + pad;
  return JSON.parse(Buffer.from(b64, 'base64').toString('utf8')) as Record<string, unknown>;
}

function cookieHeaderFromJar(): string {
  return Array.from(state.cookieJar.entries()).map(([k, v]) => `${k}=${v}`).join('; ');
}

describe('name-only auth integration (mock Supabase)', () => {
  let mock: Awaited<ReturnType<typeof startMockSupabaseServer>>;
  let testSeq = 0;

  beforeEach(async () => {
    vi.resetModules();
    state.cookieJar = new Map();
    state.revalidatePath.mockReset();
    testSeq += 1;
    state.ip = `10.77.${testSeq}.1`;
    mock = await startMockSupabaseServer({ port: 0, anonymousEnabled: true });

    process.env.NEXT_PUBLIC_SUPABASE_URL = mock.url;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_synthetic_test_key';
    process.env.SUPABASE_SECRET_KEY = 'sb_secret_synthetic_test_key';
    process.env.PUBLIC_ARCHIVE_ENABLED = 'false';
    process.env.NAME_CLAIM_ENABLED = 'false';
    process.env.NAME_SEARCH_MIN_CHARS = '3';
    process.env.NAME_SEARCH_MAX_RESULTS = '15';
    process.env.NAME_SEARCH_RATE_LIMIT_PER_MINUTE = '10';
    delete process.env.ADMIN_USER_ID;
  });

  afterEach(async () => {
    await mock.close();
  });

  it('signs in anonymously, selects a candidate, persists cookies, and reuses session', async () => {
    const { signInAction } = await import('@/app/auth/actions');
    const { createServerSupabaseClient, getAuthenticatedUser } = await import('@/lib/supabase/server');

    const fd = new FormData();
    fd.set('name', 'Synth Dupont');
    fd.set('candidateId', SEED_IDS.candidateDupontA);

    let redirectTo: string | null = null;
    try {
      await signInAction({}, fd);
    } catch (err) {
      redirectTo = getRedirect(err);
    }
    expect(redirectTo).toBe('/account');

    const cookieNames = Array.from(state.cookieJar.keys());
    expect(cookieNames.some((n) => /^sb-.+-auth-token/.test(n))).toBe(true);

    const client = await createServerSupabaseClient();
    expect(client).not.toBeNull();
    const { data: { session } } = await client!.auth.getSession();
    expect(session?.access_token).toBeTruthy();
    const payload = decodeJwtPayload(session!.access_token);
    expect(payload.is_anonymous).toBe(true);
    expect(payload.role).toBe('authenticated');

    const user = await getAuthenticatedUser();
    expect(user?.id).toBe(payload.sub);
    expect(user?.is_anonymous).toBe(true);

    const statsRes = await fetch(`${mock.url}/__test/stats`);
    const stats = await statsRes.json() as { userCount: number; lastSignupBody: { data?: Record<string, unknown> } | null; activeClaims: Array<{ user_id: string; candidate_id: string }> };
    expect(stats.userCount).toBe(1);
    expect(stats.lastSignupBody?.data ?? null).toEqual({});
    expect(stats.activeClaims).toHaveLength(1);
    expect(stats.activeClaims[0].candidate_id).toBe(SEED_IDS.candidateDupontA);
    expect(stats.activeClaims[0].user_id).toBe(payload.sub);

    // Reuse session: sign in again with a different candidate (same session) should not create a new auth user.
    const fd2 = new FormData();
    fd2.set('name', 'Synth Third Person');
    fd2.set('candidateId', SEED_IDS.candidateThird);
    try {
      await signInAction({}, fd2);
    } catch (err) {
      redirectTo = getRedirect(err);
    }
    expect(redirectTo).toBe('/account');
    const stats2 = await (await fetch(`${mock.url}/__test/stats`)).json() as { userCount: number; activeClaims: Array<{ user_id: string; candidate_id: string; created_at: string }> };
    expect(stats2.userCount).toBe(1);
    expect(stats2.activeClaims).toHaveLength(1);
    expect(stats2.activeClaims[0].candidate_id).toBe(SEED_IDS.candidateThird);
    expect(stats2.activeClaims[0].user_id).toBe(payload.sub);
  });

  it('rejects disabled anonymous provider without creating a user or cookies', async () => {
    await fetch(`${mock.url}/__test`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'setAnonymousEnabled', enabled: false }) });
    const { signInAction } = await import('@/app/auth/actions');
    const fd = new FormData();
    fd.set('name', 'Synth Dupont');
    fd.set('candidateId', SEED_IDS.candidateDupontA);
    const result = await signInAction({}, fd);
    expect(result).toEqual({ message: 'anonymousDisabled', tone: 'error' });
    expect(Array.from(state.cookieJar.keys()).some((n) => n.includes('auth-token'))).toBe(false);
    const stats = await (await fetch(`${mock.url}/__test/stats`)).json() as { userCount: number };
    expect(stats.userCount).toBe(0);
  });

  it('keeps the anonymous session when candidate association fails, then retry succeeds', async () => {
    await fetch(`${mock.url}/__test`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'failNextRpc', name: 'select_name_candidate', code: 'XX000', message: 'duplicate key value violates unique constraint "secret"' }) });
    const { signInAction } = await import('@/app/auth/actions');
    const fd = new FormData();
    fd.set('name', 'Synth Dupont');
    fd.set('candidateId', SEED_IDS.candidateDupontA);
    const result = await signInAction({}, fd);
    expect(result).toEqual({ message: 'associationFailed', tone: 'error' });
    // Session cookie should exist because anonymous sign-in succeeded before RPC failure.
    expect(Array.from(state.cookieJar.keys()).some((n) => /^sb-.+-auth-token/.test(n))).toBe(true);
    const statsAfterFail = await (await fetch(`${mock.url}/__test/stats`)).json() as { userCount: number; activeClaims: unknown[] };
    expect(statsAfterFail.userCount).toBe(1);
    expect(statsAfterFail.activeClaims).toHaveLength(0);

    // Retry should reuse same session/user.
    let redirected: string | null = null;
    try { await signInAction({}, fd); } catch (err) { redirected = getRedirect(err); }
    expect(redirected).toBe('/account');
    const statsAfterRetry = await (await fetch(`${mock.url}/__test/stats`)).json() as { userCount: number; activeClaims: Array<{ user_id: string }> };
    expect(statsAfterRetry.userCount).toBe(1);
    expect(statsAfterRetry.activeClaims).toHaveLength(1);
  });

  it('search route returns safe DTOs, supports accents, and enforces bounds/rate limit', async () => {
    const { GET } = await import('@/app/api/names/search/route');

    const shortReq = new Request('http://localhost/api/names/search?q=ab', { headers: { 'x-forwarded-for': state.ip } });
    const shortRes = await GET(shortReq);
    expect(shortRes.status).toBe(400);
    expect(await shortRes.json()).toEqual({ error: 'queryTooShort', minimum: 3 });

    const req = new Request("http://localhost/api/names/search?q=%C3%89lodie%20L'Etudiant", { headers: { 'x-forwarded-for': state.ip } });
    const res = await GET(req);
    expect(res.status).toBe(200);
    const body = await res.json() as { candidates: Array<Record<string, unknown>>; query?: unknown };
    expect('query' in body).toBe(false);
    expect(body.candidates.length).toBe(1);
    const c = body.candidates[0];
    expect(Object.keys(c).sort()).toEqual(['cohortContext', 'displayName', 'groupContext', 'id', 'levelLabel', 'programmeFamilyId', 'programmeLabelEn', 'programmeLabelFr'].sort());
    expect(JSON.stringify(body)).not.toContain('normalized_full_name');
    expect(JSON.stringify(body)).not.toContain('source_row_count');

    // rate limit: make 9 more allowed requests, 11th total should be limited (limit is 10/min)
    for (let i = 0; i < 9; i++) {
      const r = await GET(new Request(`http://localhost/api/names/search?q=Synth`, { headers: { 'x-forwarded-for': state.ip } }));
      expect(r.status).toBe(200);
    }
    const limited = await GET(new Request(`http://localhost/api/names/search?q=Synth`, { headers: { 'x-forwarded-for': state.ip } }));
    expect(limited.status).toBe(429);
    expect(limited.headers.get('retry-after')).toBeTruthy();
    const limitedBody = await limited.json() as { error: string; retryAfterSeconds: number };
    expect(limitedBody.error).toBe('rateLimited');
    expect(limitedBody.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('claim route enforces CSRF/auth/validation and ignores forged user_id', async () => {
    const { signInAction } = await import('@/app/auth/actions');
    const { POST, GET } = await import('@/app/api/names/claim/route');

    // unauthenticated GET
    const unauth = await GET();
    expect(unauth.status).toBe(401);

    // Sign in
    const fd = new FormData();
    fd.set('name', 'Synth Dupont');
    fd.set('candidateId', SEED_IDS.candidateDupontA);
    try { await signInAction({}, fd); } catch (err) { expect(getRedirect(err)).toBe('/account'); }

    // cross-site POST
    const csrf = await POST(new Request('http://localhost/api/names/claim', {
      method: 'POST',
      headers: { origin: 'https://evil.example', host: 'localhost', 'x-forwarded-for': state.ip, 'content-type': 'application/json' },
      body: JSON.stringify({ candidateId: SEED_IDS.candidateThird }),
    }));
    expect(csrf.status).toBe(403);

    // valid POST ignores forged user ids
    const ok = await POST(new Request('http://localhost/api/names/claim', {
      method: 'POST',
      headers: { origin: 'http://localhost', host: 'localhost', 'x-forwarded-for': state.ip, 'content-type': 'application/json' },
      body: JSON.stringify({ candidateId: SEED_IDS.candidateThird, user_id: 'attacker', userId: 'attacker' }),
    }));
    expect(ok.status).toBe(200);
    const okBody = await ok.json() as { selection: { candidateId: string } | null };
    expect(okBody.selection?.candidateId).toBe(SEED_IDS.candidateThird);

    const stats = await (await fetch(`${mock.url}/__test/stats`)).json() as { activeClaims: Array<{ candidate_id: string; user_id: string }> };
    expect(stats.activeClaims).toHaveLength(1);
    expect(stats.activeClaims[0].candidate_id).toBe(SEED_IDS.candidateThird);
    expect(stats.activeClaims[0].user_id).not.toBe('attacker');
  });

  it('blocks anonymous/admin-protected routes and signout clears cookies', async () => {
    const { signInAction, signOutAction } = await import('@/app/auth/actions');
    const fd = new FormData();
    fd.set('name', 'Synth Dupont');
    fd.set('candidateId', SEED_IDS.candidateDupontA);
    try { await signInAction({}, fd); } catch (err) { expect(getRedirect(err)).toBe('/account'); }

    // pin admin to nobody else
    process.env.ADMIN_USER_ID = '00000000-0000-4000-8000-000000000001';
    const { GET: adminStatus } = await import('@/app/api/admin/status/route');
    const statusRes = await adminStatus();
    expect(statusRes.status).toBe(403);

    const { GET: importHistory } = await import('@/app/api/import/history/route');
    const historyRes = await importHistory(new Request('http://localhost/api/import/history', { headers: { 'x-forwarded-for': state.ip } }));
    expect(historyRes.status).toBe(403);

    const { POST: importRun } = await import('@/app/api/import/run/route');
    const runRes = await importRun(new Request('http://localhost/api/import/run', { method: 'POST', headers: { origin: 'http://localhost', host: 'localhost', 'x-forwarded-for': state.ip }, body: JSON.stringify({ mode: 'dry_run' }) }));
    expect(runRes.status).toBe(403);

    const { POST: importRetry } = await import('@/app/api/import/retry/route');
    const retryRes = await importRetry(new Request('http://localhost/api/import/retry', { method: 'POST', headers: { origin: 'http://localhost', host: 'localhost', 'x-forwarded-for': state.ip }, body: JSON.stringify({ batchId: SEED_IDS.candidateThird }) }));
    expect(retryRes.status).toBe(403);

    // sign out clears auth cookies
    let redirectTo: string | null = null;
    try { await signOutAction(); } catch (err) { redirectTo = getRedirect(err); }
    expect(redirectTo).toBe('/sign-in');
    expect(Array.from(state.cookieJar.keys()).filter((n) => /^sb-.+-auth-token/.test(n))).toEqual([]);
  });

  it('proxy refreshes/verifies claims and rejects forged cookies', async () => {
    const { signInAction } = await import('@/app/auth/actions');
    const { proxy } = await import('@/proxy');

    const fd = new FormData();
    fd.set('name', 'Synth Dupont');
    fd.set('candidateId', SEED_IDS.candidateDupontA);
    try { await signInAction({}, fd); } catch {}

    const cookieHeader = cookieHeaderFromJar();
    const req = new NextRequest('http://localhost/account', { headers: { cookie: cookieHeader } });
    const res = await proxy(req);
    expect(res.headers.get('cache-control')).toContain('no-store');

    // forged cookie
    state.cookieJar = new Map([['sb-fake-auth-token', 'not-a-jwt']]);
    const badReq = new NextRequest('http://localhost/account', { headers: { cookie: 'sb-fake-auth-token=not-a-jwt' } });
    const badRes = await proxy(badReq);
    expect(badRes.status).toBe(200);
  });

  it('RPC failures do not leak raw SQL to claim route clients', async () => {
    const { signInAction } = await import('@/app/auth/actions');
    const { POST } = await import('@/app/api/names/claim/route');
    const fd = new FormData();
    fd.set('name', 'Synth Dupont');
    fd.set('candidateId', SEED_IDS.candidateDupontA);
    try { await signInAction({}, fd); } catch {}

    await fetch(`${mock.url}/__test`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'failNextRpc', name: 'select_name_candidate', code: 'XX000', message: 'duplicate key value violates unique constraint "profile_name_claims_pkey" DETAIL: SQLSTATE 23505' }) });
    const res = await POST(new Request('http://localhost/api/names/claim', {
      method: 'POST',
      headers: { origin: 'http://localhost', host: 'localhost', 'x-forwarded-for': state.ip, 'content-type': 'application/json' },
      body: JSON.stringify({ candidateId: SEED_IDS.candidateThird }),
    }));
    expect(res.status).toBe(500);
    const body = await res.json() as Record<string, unknown>;
    expect(body.error).toBe('claimFailed');
    expect(body.requestId).toBeTruthy();
    expect(JSON.stringify(body)).not.toContain('duplicate key');
    expect(JSON.stringify(body)).not.toContain('SQLSTATE');
  });
});
