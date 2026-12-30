/**
 * Live two-user RLS verification against a Supabase project with the foundation
 * migration applied. Opt-in only: RUN_RLS_INTEGRATION_TESTS=true npm run test:rls
 * Creates temporary synthetic users/rows and deletes them in `finally`.
 * Never prints keys, tokens or personal data.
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
        .filter((line) => line && !line.startsWith('#'))
        .map((line) => line.split('=', 2)),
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

const admin = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { headers: { 'User-Agent': 'm-ark-server/0.1' } },
});

const suffix = randomUUID().slice(0, 8);
const password = `RLS-test-${randomUUID()}`;
const results = [];
let userA;
let userB;
let documentId;
let candidateId;

function check(name, condition) {
  results.push({ name, passed: Boolean(condition) });
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}`);
}

function userClient(accessToken) {
  return createClient(url, publishable, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}

try {
  const createA = await admin.auth.admin.createUser({
    email: `rls-a-${suffix}@example.invalid`,
    password,
    email_confirm: true,
  });
  const createB = await admin.auth.admin.createUser({
    email: `rls-b-${suffix}@example.invalid`,
    password,
    email_confirm: true,
  });
  if (createA.error || createB.error || !createA.data.user || !createB.data.user) {
    throw new Error('Could not create temporary test users.');
  }
  userA = createA.data.user;
  userB = createB.data.user;

  const signA = await createClient(url, publishable, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth.signInWithPassword({ email: `rls-a-${suffix}@example.invalid`, password });
  const signB = await createClient(url, publishable, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).auth.signInWithPassword({ email: `rls-b-${suffix}@example.invalid`, password });
  if (signA.error || signB.error) throw new Error('Could not sign in temporary test users.');
  const clientA = userClient(signA.data.session.access_token);
  const clientB = userClient(signB.data.session.access_token);

  const doc = await admin
    .from('documents')
    .insert({
      drive_file_id: `rls-synthetic-${suffix}`,
      original_name: 'rls-synthetic.pdf',
      mime_type: 'application/pdf',
      status: 'active',
    })
    .select('id')
    .single();
  if (doc.error) throw new Error(`Document setup failed: ${doc.error.message}`);
  documentId = doc.data.id;

  const version = await admin
    .from('document_versions')
    .insert({ document_id: documentId, content_sha256: 'a'.repeat(64) })
    .select('id')
    .single();
  if (version.error) throw new Error(`Version setup failed: ${version.error.message}`);

  const grade = await admin.from('grade_records').insert({
    document_version_id: version.data.id,
    page_number: 1,
    source_row_number: 1,
    normalized_full_name: 'rls synthetic',
    grade_raw_text: '12',
    grade_value_kind: 'numeric',
    source_row_fingerprint: `rls-${suffix}`,
    review_status: 'approved',
  });
  check('service role can insert synthetic grade row', !grade.error);

  const candidate = await admin
    .from('student_name_candidates')
    .insert({
      display_name: 'RLS Synthetic',
      normalized_full_name: 'rls synthetic',
      candidate_status: 'available',
    })
    .select('id')
    .single();
  if (candidate.error) throw new Error(`Candidate setup failed: ${candidate.error.message}`);
  candidateId = candidate.data.id;

  const link = await admin.from('student_name_candidate_records').insert({
    candidate_id: candidateId,
    grade_record_id: (await admin.from('grade_records').select('id').single()).data.id,
    link_status: 'exact',
  });
  check('service role can link candidate to source row', !link.error);

  check('user A cannot SELECT grade_records', (await clientA.from('grade_records').select('id')).error !== null);
  check(
    'user A cannot SELECT student_name_candidates',
    (await clientA.from('student_name_candidates').select('id')).error !== null,
  );

  check(
    'user A can create own profile',
    !(await clientA.from('profiles').insert({ id: userA.id, locale: 'en', theme: 'light' })).error,
  );
  check(
    'user B can create own profile',
    !(await clientB.from('profiles').insert({ id: userB.id, locale: 'fr', theme: 'dark' })).error,
  );
  const profilesA = await clientA.from('profiles').select('id');
  check(
    'user A sees only own profile',
    !profilesA.error && profilesA.data.length === 1 && profilesA.data[0].id === userA.id,
  );

  const claimA = await clientA.from('profile_name_claims').insert({
    user_id: userA.id,
    candidate_id: candidateId,
  });
  const claimB = await clientB.from('profile_name_claims').insert({
    user_id: userB.id,
    candidate_id: candidateId,
  });
  check('both accounts can claim the same candidate', !claimA.error && !claimB.error);

  const claimsA = await clientA.from('profile_name_claims').select('id, user_id');
  check(
    'user A cannot read user B claims',
    !claimsA.error && claimsA.data.length === 1 && claimsA.data[0].user_id === userA.id,
  );

  const crossUser = await clientA.from('profile_name_claims').insert({
    user_id: userB.id,
    candidate_id: candidateId,
  });
  check('user A cannot create a claim for user B', crossUser.error !== null);

  const forgedStatus = await clientA.from('profile_name_claims').insert({
    user_id: userA.id,
    candidate_id: candidateId,
    claim_status: 'verified',
  });
  check('user A cannot set claim_status to verified', forgedStatus.error !== null);

  const ownClaims = await clientA.from('profile_name_claims').select('id');
  const revoked = await clientB
    .from('profile_name_claims')
    .update({ revoked_at: new Date().toISOString() })
    .eq('user_id', userB.id);
  check('user B can revoke own claim', !revoked.error && (revoked.data?.length ?? 0) === 1);
  check('user A cannot revoke user B claim', (await clientA
    .from('profile_name_claims')
    .update({ revoked_at: new Date().toISOString() })
    .eq('user_id', userB.id)).data?.length === 0);
  check('user A still has own claim', (ownClaims.data?.length ?? 0) === 1);

  const failed = results.filter((r) => !r.passed);
  console.log(`\nRLS integration: ${results.length} checks, ${failed.length} failures`);
  if (failed.length) process.exitCode = 1;
} finally {
  if (candidateId) await admin.from('student_name_candidates').delete().eq('id', candidateId);
  if (documentId) await admin.from('documents').delete().eq('id', documentId);
  if (userA) await admin.auth.admin.deleteUser(userA.id);
  if (userB) await admin.auth.admin.deleteUser(userB.id);
}
