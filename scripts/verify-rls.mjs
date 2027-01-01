/**
 * Live RLS/name-claim verification against a Supabase project with migrations applied.
 * Opt-in only: RUN_RLS_INTEGRATION_TESTS=true npm run test:rls
 *
 * Supports two modes:
 * - RLS_TEST_ANONYMOUS=true (default when no email/password provided): creates two
 *   anonymous Auth users via signInAnonymously() and verifies name-claim RPC/RLS.
 * - RLS_TEST_ANONYMOUS=false: legacy permanent-user mode (requires auth signups enabled).
 *
 * Safety: refuses non-loopback URLs unless RLS_TEST_ALLOW_REMOTE=true.
 * Creates temporary synthetic users/rows and deletes/cleans them in `finally`.
 * Never prints keys, tokens, or personal data.
 */
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const RUN = process.env.RUN_RLS_INTEGRATION_TESTS === 'true';
if (!RUN) {
  console.log('RLS integration test skipped (set RUN_RLS_INTEGRATION_TESTS=true to run).');
  process.exit(0);
}

function loadEnv() {
  let local = {};
  try {
    local = Object.fromEntries(
      readFileSync('.env.local', 'utf8')
        .split(/\r?\n/)
        .filter((line) => line && !line.startsWith('#') && line.includes('='))
        .map((line) => {
          const idx = line.indexOf('=');
          return [line.slice(0, idx), line.slice(idx + 1)];
        }),
    );
  } catch {
    // rely on process.env
  }
  return { ...local, ...process.env };
}

const env = loadEnv();
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const publishable = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = env.SUPABASE_SECRET_KEY;
if (!url || !publishable || !secret) {
  throw new Error('Missing Supabase URL, publishable key or secret key.');
}

const host = new URL(url).hostname;
const loopback = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
if (!loopback && env.RLS_TEST_ALLOW_REMOTE !== 'true') {
  throw new Error(
    `Refusing to run RLS integration against non-loopback host "${host}" without RLS_TEST_ALLOW_REMOTE=true.`,
  );
}

const useAnonymous = env.RLS_TEST_ANONYMOUS !== 'false';

const admin = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { headers: { 'User-Agent': 'm-ark-server/0.1' } },
});

const suffix = randomUUID().slice(0, 8);
const results = [];
let userA;
let userB;
let clientA;
let clientB;
let candidateId1;
let candidateId2;
let levelId;

function check(name, condition) {
  results.push({ name, passed: Boolean(condition) });
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}`);
}

try {
  // Setup: create synthetic level + two candidates as service role.
  const level = await admin
    .from('academic_levels')
    .insert({ programme_family_id: 'licence', raw_label: `RLS Test Level ${suffix}` })
    .select('id')
    .single();
  if (level.error) throw new Error(`Level setup failed: ${level.error.code ?? level.error.message}`);
  levelId = level.data.id;

  const c1 = await admin
    .from('student_name_candidates')
    .insert({ display_name: `RLS Synth ${suffix} A`, normalized_full_name: `rls synth ${suffix} a`, candidate_status: 'available', programme_family_id: 'licence', academic_level_id: levelId })
    .select('id')
    .single();
  const c2 = await admin
    .from('student_name_candidates')
    .insert({ display_name: `RLS Synth ${suffix} B`, normalized_full_name: `rls synth ${suffix} b`, candidate_status: 'available', programme_family_id: 'licence', academic_level_id: levelId })
    .select('id')
    .single();
  if (c1.error || c2.error) throw new Error(`Candidate setup failed: ${c1.error?.code ?? c2.error?.code ?? 'unknown'}`);
  candidateId1 = c1.data.id;
  candidateId2 = c2.data.id;

  if (useAnonymous) {
    clientA = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
    clientB = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
    const signA = await clientA.auth.signInAnonymously();
    const signB = await clientB.auth.signInAnonymously();
    if (signA.error || signB.error || !signA.data.user || !signB.data.user) {
      throw new Error(`Anonymous sign-in failed (is Anonymous provider enabled?): ${signA.error?.code ?? signB.error?.code ?? 'unknown'}`);
    }
    userA = signA.data.user;
    userB = signB.data.user;
  } else {
    const password = `RLS-test-${randomUUID()}`;
    const createA = await admin.auth.admin.createUser({ email: `rls-a-${suffix}@example.invalid`, password, email_confirm: true });
    const createB = await admin.auth.admin.createUser({ email: `rls-b-${suffix}@example.invalid`, password, email_confirm: true });
    if (createA.error || !createA.data.user || createB.error || !createB.data.user) {
      throw new Error('Could not create temporary test users.');
    }
    userA = createA.data.user;
    userB = createB.data.user;
    clientA = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
    clientB = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
    const signA = await clientA.auth.signInWithPassword({ email: `rls-a-${suffix}@example.invalid`, password });
    const signB = await clientB.auth.signInWithPassword({ email: `rls-b-${suffix}@example.invalid`, password });
    if (signA.error || signB.error) throw new Error('Could not sign in temporary test users.');
  }

  // Direct table reads/writes must be denied.
  check('user A cannot SELECT grade_records', (await clientA.from('grade_records').select('id').limit(1)).error !== null);
  check('user A cannot SELECT student_name_candidates', (await clientA.from('student_name_candidates').select('id').limit(1)).error !== null);
  check('direct INSERT into profile_name_claims denied', (await clientA.from('profile_name_claims').insert({ user_id: userA.id, candidate_id: candidateId1 })).error?.code === '42501');
  check('direct UPDATE of profile_name_claims denied', (await clientA.from('profile_name_claims').update({ claim_status: 'verified' }).eq('user_id', userA.id)).error?.code === '42501');

  // RPC selection flow
  const selA = await clientA.rpc('select_name_candidate', { p_candidate_id: candidateId1 });
  const selB = await clientB.rpc('select_name_candidate', { p_candidate_id: candidateId1 });
  check('user A can select candidate via RPC', !selA.error && Array.isArray(selA.data) && selA.data[0]?.claim_status === 'self_claimed_unverified');
  check('user B can select same candidate via RPC (no first-wins)', !selB.error && Array.isArray(selB.data));

  const claimsA = await clientA.from('profile_name_claims').select('id, user_id, candidate_id, revoked_at');
  check('user A sees only own claim rows', !claimsA.error && (claimsA.data ?? []).every((r) => r.user_id === userA.id) && (claimsA.data ?? []).length === 1);

  const myA = await clientA.rpc('get_my_selected_candidate');
  const myB = await clientB.rpc('get_my_selected_candidate');
  check('get_my_selected_candidate returns caller selection (A)', !myA.error && Array.isArray(myA.data) && myA.data[0]?.candidate_id === candidateId1);
  check('get_my_selected_candidate returns caller selection (B)', !myB.error && Array.isArray(myB.data) && myB.data[0]?.candidate_id === candidateId1);

  // switch A to candidate2 => A has exactly 1 active selection, B unchanged
  const switchA = await clientA.rpc('select_name_candidate', { p_candidate_id: candidateId2 });
  check('user A can switch selection', !switchA.error);
  const activeA = (await clientA.from('profile_name_claims').select('candidate_id, revoked_at')).data ?? [];
  check('user A has exactly one active selection after switch', activeA.filter((r) => r.revoked_at === null).length === 1 && activeA.some((r) => r.candidate_id === candidateId2 && r.revoked_at === null));
  const myBAfter = await clientB.rpc('get_my_selected_candidate');
  check('user B selection unaffected by A switch', !myBAfter.error && Array.isArray(myBAfter.data) && myBAfter.data[0]?.candidate_id === candidateId1);

  // clear B
  const clearB = await clientB.rpc('clear_name_candidate_selection');
  check('user B can clear selection', !clearB.error);
  const myBAfterClear = await clientB.rpc('get_my_selected_candidate');
  check('user B selection cleared', !myBAfterClear.error && Array.isArray(myBAfterClear.data) && myBAfterClear.data.length === 0);
  const myAAfterClear = await clientA.rpc('get_my_selected_candidate');
  check('user A selection unaffected by B clear', !myAAfterClear.error && Array.isArray(myAAfterClear.data) && myAAfterClear.data[0]?.candidate_id === candidateId2);

  // cannot forge verified status
  check('direct forged verified status insert denied', (await clientA.from('profile_name_claims').insert({ user_id: userA.id, candidate_id: candidateId1, claim_status: 'verified' })).error !== null);

  const failed = results.filter((r) => !r.passed);
  console.log(`\nRLS integration: ${results.length} checks, ${failed.length} failures`);
  if (failed.length) process.exitCode = 1;
} finally {
  // Best-effort cleanup. For anonymous users admin deletion may fail; that's ok.
  if (candidateId1 || candidateId2) {
    if (userA) await admin.from('profile_name_claims').delete().eq('user_id', userA.id);
    if (userB) await admin.from('profile_name_claims').delete().eq('user_id', userB.id);
  }
  if (candidateId1) await admin.from('student_name_candidates').delete().eq('id', candidateId1);
  if (candidateId2) await admin.from('student_name_candidates').delete().eq('id', candidateId2);
  if (levelId) await admin.from('academic_levels').delete().eq('id', levelId);
  if (!useAnonymous) {
    if (userA) await admin.auth.admin.deleteUser(userA.id);
    if (userB) await admin.auth.admin.deleteUser(userB.id);
  }
}
