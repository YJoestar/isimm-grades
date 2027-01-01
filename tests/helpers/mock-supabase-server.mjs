import { createPublicKey, createSign, generateKeyPairSync, randomUUID, verify as cryptoVerify } from 'node:crypto';
import http from 'node:http';
import { pathToFileURL } from 'node:url';

const PYTHON_WHITESPACE_SPLIT = /[\t\n\v\f\r \u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\u001c-\u001f]+/u;
function hasNonZeroCombiningClass(char) {
  if (char === '\u0345') return true;
  const pair = '\u0345' + char;
  return pair.normalize('NFD') !== pair;
}
function stripCombiningLikePython(text) {
  let out = '';
  for (const ch of text.normalize('NFD')) {
    if (!hasNonZeroCombiningClass(ch)) out += ch;
  }
  return out;
}
export function normalizeNameForSearch(name) {
  let text = String(name).normalize('NFKC');
  text = text.split(PYTHON_WHITESPACE_SPLIT).filter(Boolean).join(' ');
  text = text.toLowerCase().replace(/ß/g, 'ss').replace(/ς/g, 'σ');
  text = text
    .replace(/\u2019/g, "'")
    .replace(/\u2018/g, "'")
    .replace(/\u2032/g, "'")
    .replace(/\u2013/g, '-')
    .replace(/\u2014/g, '-')
    .replace(/\u2212/g, '-');
  return stripCombiningLikePython(text);
}
export function escapeIlikePattern(value) {
  return String(value).replace(/[\\%_]/g, '\\$&');
}

function b64url(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}
function b64urlJson(obj) { return b64url(JSON.stringify(obj)); }
function decodeB64url(str) {
  const pad = str.length % 4 === 2 ? '==' : str.length % 4 === 3 ? '=' : '';
  return Buffer.from(str.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64');
}

const SECRET_KEY = 'sb_secret_synthetic_test_key';

export const SEED_IDS = {
  programmeLicence: 'licence',
  programmeEngineering: 'engineering',
  levelLicence1: '11111111-1111-4111-8111-111111111111',
  levelIng2: '22222222-2222-4222-8222-222222222222',
  candidateDupontA: '33333333-3333-4333-8333-333333333333',
  candidateDupontB: '44444444-4444-4444-8444-444444444444',
  candidateElodie: '55555555-5555-4555-8555-555555555555',
  candidateZero: '66666666-6666-4666-8666-666666666666',
  candidateUnavailable: '77777777-7777-4777-8777-777777777777',
  candidateThird: '88888888-8888-4888-8888-888888888888',
};

function seedData() {
  const programmeFamilies = [
    { id: 'preparatory', label_en: 'Preparatory Cycle', label_fr: 'Cycle préparatoire' },
    { id: 'licence', label_en: 'Licence', label_fr: 'Licence' },
    { id: 'engineering', label_en: 'Engineering Cycle', label_fr: 'Cycle ingénieur' },
    { id: 'master', label_en: 'Master', label_fr: 'Master' },
  ];
  const academicLevels = [
    { id: SEED_IDS.levelLicence1, programme_family_id: 'licence', raw_label: 'Licence 1' },
    { id: SEED_IDS.levelIng2, programme_family_id: 'engineering', raw_label: '2ème année ingénieur' },
  ];
  const candidates = [
    { id: SEED_IDS.candidateDupontA, display_name: 'Synth Dupont', normalized_full_name: normalizeNameForSearch('Synth Dupont'), programme_family_id: 'licence', academic_level_id: SEED_IDS.levelLicence1, cohort_context: '2025-2026', group_context: 'A', candidate_status: 'available' },
    { id: SEED_IDS.candidateDupontB, display_name: 'Synth Dupont', normalized_full_name: normalizeNameForSearch('Synth Dupont'), programme_family_id: 'engineering', academic_level_id: SEED_IDS.levelIng2, cohort_context: '2024-2025', group_context: 'B', candidate_status: 'available' },
    { id: SEED_IDS.candidateElodie, display_name: 'Élodie L’Étudiant', normalized_full_name: normalizeNameForSearch('Élodie L’Étudiant'), programme_family_id: 'licence', academic_level_id: SEED_IDS.levelLicence1, cohort_context: '2025-2026', group_context: 'C', candidate_status: 'available' },
    { id: SEED_IDS.candidateZero, display_name: 'Synth-Zéro Hôte', normalized_full_name: normalizeNameForSearch('Synth-Zéro Hôte'), programme_family_id: 'licence', academic_level_id: SEED_IDS.levelLicence1, cohort_context: '2025-2026', group_context: 'D', candidate_status: 'available' },
    { id: SEED_IDS.candidateUnavailable, display_name: 'Synth Unavailable Person', normalized_full_name: normalizeNameForSearch('Synth Unavailable Person'), programme_family_id: 'licence', academic_level_id: SEED_IDS.levelLicence1, cohort_context: '2025-2026', group_context: 'E', candidate_status: 'review_required' },
    { id: SEED_IDS.candidateThird, display_name: 'Synth Third Person', normalized_full_name: normalizeNameForSearch('Synth Third Person'), programme_family_id: 'master', academic_level_id: null, cohort_context: '2025-2026', group_context: null, candidate_status: 'available' },
  ];
  return { programmeFamilies, academicLevels, candidates };
}

function sendJson(res, status, body, extraHeaders = {}) {
  const text = body === null ? '' : JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text), ...extraHeaders });
  res.end(text);
}
function sendEmpty(res, status, extraHeaders = {}) {
  res.writeHead(status, extraHeaders);
  res.end();
}
async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return raw; }
}

function parseEq(value) {
  if (typeof value !== 'string') return null;
  const idx = value.indexOf('.');
  if (idx < 0) return null;
  return { op: value.slice(0, idx), val: value.slice(idx + 1) };
}

function ilikeToRegex(pattern) {
  // PostgREST ilike pattern: % and _ wildcards, \ escapes.
  let out = '^';
  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (ch === '\\' && i + 1 < pattern.length) {
      const next = pattern[i + 1];
      out += next.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      i += 1;
    } else if (ch === '%') {
      out += '.*';
    } else if (ch === '_') {
      out += '.';
    } else {
      out += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  out += '$';
  return new RegExp(out, 'i');
}

function projectRow(row, select) {
  if (!select || select === '*') return { ...row };
  const cols = select.split(',').map((s) => s.trim()).filter(Boolean);
  const out = {};
  for (const col of cols) out[col] = row[col] ?? null;
  return out;
}

export async function startMockSupabaseServer(options = {}) {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const publicJwk = publicKey.export({ format: 'jwk' });
  const kid = randomUUID();
  let anonymousEnabled = options.anonymousEnabled !== false;
  let failNextRpc = null; // { name, code, message }
  let failNextGetSelection = null;

  const state = {
    users: new Map(), // id -> user
    sessions: new Map(), // session_id -> { userId, refreshToken, revoked, expiresAt }
    refreshTokens: new Map(), // token -> session_id
    claims: [], // { id, user_id, candidate_id, claim_status, created_at, revoked_at }
    ...seedData(),
  };

  const stats = {
    userCount: 0,
    lastSignupBody: null,
    requestCounts: { signup: 0, token: 0, user: 0, jwks: 0, rest: 0, rpc: 0 },
    candidateRequests: [],
  };

  function getBaseUrl() {
    const addr = server.address();
    return `http://127.0.0.1:${addr.port}`;
  }

  function signJwt(user, sessionId, expiresInSeconds = 3600) {
    const now = Math.floor(Date.now() / 1000);
    const header = { alg: 'ES256', typ: 'JWT', kid };
    const payload = {
      iss: `${getBaseUrl()}/auth/v1`,
      aud: 'authenticated',
      sub: user.id,
      role: 'authenticated',
      is_anonymous: true,
      exp: now + expiresInSeconds,
      iat: now,
      session_id: sessionId,
      aal: 'aal1',
      amr: [],
      app_metadata: { provider: 'anonymous', providers: ['anonymous'] },
      user_metadata: {},
    };
    const signingInput = `${b64urlJson(header)}.${b64urlJson(payload)}`;
    const sig = createSign('sha256').update(signingInput).sign({ key: privateKey, dsaEncoding: 'ieee-p1363' });
    return { token: `${signingInput}.${b64url(sig)}`, payload };
  }

  function verifyBearer(req) {
    const auth = req.headers.authorization;
    if (typeof auth !== 'string' || !auth.startsWith('Bearer ')) return { ok: false, status: 401, error: { code: 401, error_code: 'bad_jwt', msg: 'missing bearer token' } };
    const token = auth.slice('Bearer '.length).trim();
    const parts = token.split('.');
    if (parts.length !== 3) return { ok: false, status: 401, error: { code: 401, error_code: 'bad_jwt', msg: 'invalid JWT' } };
    try {
      const header = JSON.parse(decodeB64url(parts[0]).toString('utf8'));
      const payload = JSON.parse(decodeB64url(parts[1]).toString('utf8'));
      const sig = decodeB64url(parts[2]);
      const ok = cryptoVerify('sha256', Buffer.from(`${parts[0]}.${parts[1]}`), { key: createPublicKey({ key: publicJwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, sig);
      if (!ok || header.kid !== kid) return { ok: false, status: 401, error: { code: 401, error_code: 'bad_jwt', msg: 'invalid JWT' } };
      if (typeof payload.exp !== 'number' || payload.exp <= Math.floor(Date.now() / 1000)) return { ok: false, status: 401, error: { code: 401, error_code: 'bad_jwt', msg: 'invalid JWT' } };
      const user = state.users.get(payload.sub);
      if (!user) return { ok: false, status: 401, error: { code: 401, error_code: 'bad_jwt', msg: 'invalid JWT' } };
      const session = payload.session_id ? state.sessions.get(payload.session_id) : null;
      if (session && session.revoked) return { ok: false, status: 403, error: { code: 403, error_code: 'session_not_found', msg: 'Session from session_id claim in JWT does not exist' } };
      return { ok: true, payload, user, token };
    } catch {
      return { ok: false, status: 401, error: { code: 401, error_code: 'bad_jwt', msg: 'invalid JWT' } };
    }
  }

  function isServiceRole(req) {
    const apikey = req.headers.apikey;
    const auth = req.headers.authorization;
    const bearer = typeof auth === 'string' && auth.startsWith('Bearer ') ? auth.slice(7).trim() : null;
    return apikey === SECRET_KEY || bearer === SECRET_KEY;
  }
  function makeSession(user, expiresInSeconds = 3600) {
    const sessionId = randomUUID();
    const refreshToken = randomUUID();
    const { token, payload } = signJwt(user, sessionId, expiresInSeconds);
    state.sessions.set(sessionId, { userId: user.id, refreshToken, revoked: false, expiresAt: payload.exp });
    state.refreshTokens.set(refreshToken, sessionId);
    return {
      access_token: token,
      token_type: 'bearer',
      expires_in: expiresInSeconds,
      expires_at: payload.exp,
      refresh_token: refreshToken,
      user,
    };
  }

  function activeClaimForUser(userId) {
    const active = state.claims.filter((c) => c.user_id === userId && c.revoked_at === null);
    active.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)) || String(b.id).localeCompare(String(a.id)));
    return active[0] ?? null;
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', getBaseUrl());
      const method = (req.method || 'GET').toUpperCase();
      const pathname = url.pathname;

      // test control endpoints (loopback only)
      if (pathname === '/__test' && method === 'POST') {
        const body = (await readBody(req)) || {};
        if (body.action === 'setAnonymousEnabled') anonymousEnabled = Boolean(body.enabled);
        if (body.action === 'failNextRpc') failNextRpc = { name: body.name || 'select_name_candidate', code: body.code || 'XX000', message: body.message || 'synthetic rpc failure' };
        if (body.action === 'failNextGetSelection') failNextGetSelection = { code: body.code || 'XX000', message: body.message || 'synthetic selection failure' };
        if (body.action === 'reset') {
          const seeded = seedData();
          state.users.clear(); state.sessions.clear(); state.refreshTokens.clear(); state.claims = [];
          state.programmeFamilies = seeded.programmeFamilies; state.academicLevels = seeded.academicLevels; state.candidates = seeded.candidates;
          stats.userCount = 0; stats.lastSignupBody = null; stats.requestCounts = { signup: 0, token: 0, user: 0, jwks: 0, rest: 0, rpc: 0 }; stats.candidateRequests = [];
          failNextRpc = null; failNextGetSelection = null; anonymousEnabled = true;
        }
        if (body.action === 'expireAccessTokens') {
          for (const session of state.sessions.values()) {
            if (!body.userId || session.userId === body.userId) session.expiresAt = Math.floor(Date.now() / 1000) - 10;
          }
        }
        return sendJson(res, 200, { ok: true });
      }
      if (pathname === '/__test/stats' && method === 'GET') {
        return sendJson(res, 200, {
          userCount: stats.userCount,
          users: [...state.users.values()].map((u) => ({ id: u.id, user_metadata_keys: Object.keys(u.user_metadata || {}), is_anonymous: u.is_anonymous === true })),
          lastSignupBody: stats.lastSignupBody,
          claims: state.claims.map((c) => ({ ...c })),
          activeClaims: state.claims.filter((c) => c.revoked_at === null).map((c) => ({ ...c })),
          requestCounts: { ...stats.requestCounts },
          candidateRequests: [...stats.candidateRequests],
        });
      }

      // JWKS
      if (pathname === '/auth/v1/.well-known/jwks.json' && method === 'GET') {
        stats.requestCounts.jwks += 1;
        return sendJson(res, 200, { keys: [{ ...publicJwk, kid, alg: 'ES256', use: 'sig' }] });
      }
      // settings
      if (pathname === '/auth/v1/settings' && method === 'GET') {
        return sendJson(res, 200, { external: { anonymous_users: anonymousEnabled }, disable_signup: false });
      }

      // signup (anonymous)
      if (pathname === '/auth/v1/signup' && method === 'POST') {
        stats.requestCounts.signup += 1;
        const body = (await readBody(req)) || {};
        stats.lastSignupBody = body;
        if (!anonymousEnabled) {
          return sendJson(res, 422, { code: 422, error_code: 'anonymous_provider_disabled', msg: 'Anonymous sign-ins are disabled' });
        }
        const user = {
          id: randomUUID(),
          aud: 'authenticated',
          role: 'authenticated',
          email: '',
          phone: '',
          is_anonymous: true,
          app_metadata: { provider: 'anonymous', providers: ['anonymous'] },
          user_metadata: body?.data && typeof body.data === 'object' ? body.data : {},
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        state.users.set(user.id, user);
        stats.userCount += 1;
        const session = makeSession(user, 3600);
        return sendJson(res, 200, session);
      }

      // token refresh
      if (pathname === '/auth/v1/token' && method === 'POST') {
        stats.requestCounts.token += 1;
        const body = (await readBody(req)) || {};
        const refreshToken = body?.refresh_token;
        if (typeof refreshToken !== 'string' || !state.refreshTokens.has(refreshToken)) {
          return sendJson(res, 400, { code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid refresh token' });
        }
        const sessionId = state.refreshTokens.get(refreshToken);
        const session = state.sessions.get(sessionId);
        if (!session || session.revoked || session.refreshToken !== refreshToken) {
          return sendJson(res, 400, { code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid refresh token' });
        }
        // rotate
        state.refreshTokens.delete(refreshToken);
        const user = state.users.get(session.userId);
        const next = makeSession(user, 3600);
        // mark old session revoked
        session.revoked = true;
        return sendJson(res, 200, next);
      }

      // get user
      if (pathname === '/auth/v1/user' && method === 'GET') {
        stats.requestCounts.user += 1;
        const verified = verifyBearer(req);
        if (!verified.ok) return sendJson(res, verified.status, verified.error);
        return sendJson(res, 200, verified.user);
      }

      // logout
      if (pathname === '/auth/v1/logout' && method === 'POST') {
        const verified = verifyBearer(req);
        if (verified.ok && verified.payload?.session_id) {
          const session = state.sessions.get(verified.payload.session_id);
          if (session) { session.revoked = true; state.refreshTokens.delete(session.refreshToken); }
        }
        return sendEmpty(res, 204);
      }

      // PostgREST RPC
      if (pathname.startsWith('/rest/v1/rpc/') && method === 'POST') {
        stats.requestCounts.rpc += 1;
        const fn = pathname.slice('/rest/v1/rpc/'.length);
        const verified = verifyBearer(req);
        if (!verified.ok) {
          // PostgREST RPC auth error shape as configured by migration: raise exception => 400
          return sendJson(res, 400, { code: '28000', message: 'not_authenticated', details: null, hint: null });
        }
        const body = (await readBody(req)) || {};

        if (fn === 'get_my_selected_candidate') {
          if (failNextGetSelection) { const e = failNextGetSelection; failNextGetSelection = null; return sendJson(res, 400, { code: e.code, message: e.message, details: null, hint: null }); }
          const claim = activeClaimForUser(verified.user.id);
          if (!claim) return sendJson(res, 200, []);
          const candidate = state.candidates.find((c) => c.id === claim.candidate_id);
          if (!candidate) return sendJson(res, 200, []);
          const level = state.academicLevels.find((l) => l.id === candidate.academic_level_id);
          return sendJson(res, 200, [{
            candidate_id: candidate.id,
            display_name: candidate.display_name,
            programme_family_id: candidate.programme_family_id ?? null,
            level_label: level?.raw_label ?? null,
            cohort_context: candidate.cohort_context ?? null,
            group_context: candidate.group_context ?? null,
            claim_status: claim.claim_status,
            selected_at: claim.created_at,
          }]);
        }

        if (fn === 'clear_name_candidate_selection') {
          const now = new Date().toISOString();
          let count = 0;
          for (const claim of state.claims) {
            if (claim.user_id === verified.user.id && claim.revoked_at === null) { claim.revoked_at = now; count += 1; }
          }
          return sendJson(res, 200, count);
        }

        if (fn === 'select_name_candidate') {
          if (failNextRpc && (!failNextRpc.name || failNextRpc.name === 'select_name_candidate')) {
            const e = failNextRpc; failNextRpc = null;
            return sendJson(res, 400, { code: e.code, message: e.message, details: null, hint: null });
          }
          const candidateId = body?.p_candidate_id;
          if (!candidateId) return sendJson(res, 400, { code: '22004', message: 'candidate_required', details: null, hint: null });
          const candidate = state.candidates.find((c) => c.id === candidateId && c.candidate_status === 'available');
          if (!candidate) return sendJson(res, 400, { code: 'P0002', message: 'candidate_not_available', details: null, hint: null });
          const now = new Date().toISOString();
          for (const claim of state.claims) {
            if (claim.user_id === verified.user.id && claim.revoked_at === null && claim.candidate_id !== candidateId) {
              claim.revoked_at = now;
            }
          }
          let existing = state.claims.find((c) => c.user_id === verified.user.id && c.candidate_id === candidateId && c.revoked_at === null);
          if (!existing) {
            existing = { id: randomUUID(), user_id: verified.user.id, candidate_id: candidateId, claim_status: 'self_claimed_unverified', created_at: now, revoked_at: null };
            state.claims.push(existing);
          }
          return sendJson(res, 200, [{ candidate_id: candidateId, claim_status: 'self_claimed_unverified', selected_at: existing.created_at }]);
        }

        return sendJson(res, 404, { code: 'PGRST202', message: 'function not found', details: null, hint: null });
      }

      // PostgREST tables
      if (pathname.startsWith('/rest/v1/') && (method === 'GET' || method === 'POST' || method === 'PATCH' || method === 'DELETE')) {
        stats.requestCounts.rest += 1;
        const table = pathname.slice('/rest/v1/'.length);
        const select = url.searchParams.get('select') || '*';
        const service = isServiceRole(req);
        const verified = !service ? verifyBearer(req) : { ok: true, payload: { sub: null } };

        // Handle direct access rules
        if (table === 'student_name_candidates') {
          if (!service) return sendJson(res, 403, { code: '42501', message: 'permission denied for table student_name_candidates', details: null, hint: null });
          if (method !== 'GET') return sendJson(res, 403, { code: '42501', message: 'permission denied for table student_name_candidates', details: null, hint: null });
          stats.candidateRequests.push(url.search);
          let rows = [...state.candidates];
          const statusEq = parseEq(url.searchParams.get('candidate_status'));
          if (statusEq?.op === 'eq') rows = rows.filter((r) => r.candidate_status === statusEq.val);
          const idEq = parseEq(url.searchParams.get('id'));
          if (idEq?.op === 'eq') rows = rows.filter((r) => r.id === idEq.val);
          const ilikePatterns = url.searchParams.getAll('normalized_full_name').filter((v) => v.startsWith('ilike.')).map((v) => v.slice('ilike.'.length));
          for (const pattern of ilikePatterns) {
            const re = ilikeToRegex(pattern);
            rows = rows.filter((r) => re.test(r.normalized_full_name));
          }
          const order = url.searchParams.get('order');
          if (order) {
            const parts = order.split(',').map((p) => p.trim());
            rows.sort((a, b) => {
              for (const part of parts) {
                const [col, dir] = part.split('.');
                const av = a[col] ?? '';
                const bv = b[col] ?? '';
                if (av < bv) return dir === 'desc' ? 1 : -1;
                if (av > bv) return dir === 'desc' ? -1 : 1;
              }
              return 0;
            });
          }
          const limit = Number.parseInt(url.searchParams.get('limit') || '', 10);
          if (Number.isFinite(limit)) rows = rows.slice(0, limit);
          return sendJson(res, 200, rows.map((r) => projectRow(r, select)));
        }

        if (table === 'programme_families') {
          if (method !== 'GET') return sendJson(res, 403, { code: '42501', message: 'permission denied for table programme_families', details: null, hint: null });
          let rows = [...state.programmeFamilies];
          const idIn = url.searchParams.get('id');
          if (idIn && idIn.startsWith('in.(')) {
            const ids = idIn.slice(4, -1).split(',').map((s) => s.trim()).filter(Boolean);
            rows = rows.filter((r) => ids.includes(r.id));
          }
          return sendJson(res, 200, rows.map((r) => projectRow(r, select)));
        }

        if (table === 'academic_levels') {
          if (method !== 'GET') return sendJson(res, 403, { code: '42501', message: 'permission denied for table academic_levels', details: null, hint: null });
          let rows = [...state.academicLevels];
          const idIn = url.searchParams.get('id');
          if (idIn && idIn.startsWith('in.(')) {
            const ids = idIn.slice(4, -1).split(',').map((s) => s.trim()).filter(Boolean);
            rows = rows.filter((r) => ids.includes(r.id));
          }
          return sendJson(res, 200, rows.map((r) => projectRow(r, select)));
        }

        if (table === 'profile_name_claims') {
          if (method !== 'GET') return sendJson(res, 403, { code: '42501', message: 'permission denied for table profile_name_claims', details: null, hint: null });
          if (!verified.ok) return sendJson(res, 401, { code: 'PGRST301', message: 'JWT invalid', details: null, hint: null });
          let rows = state.claims.filter((c) => service || c.user_id === verified.payload.sub);
          const uidEq = parseEq(url.searchParams.get('user_id'));
          if (uidEq?.op === 'eq') rows = rows.filter((r) => r.user_id === uidEq.val);
          const revokedIs = url.searchParams.get('revoked_at');
          if (revokedIs === 'is.null') rows = rows.filter((r) => r.revoked_at === null);
          return sendJson(res, 200, rows.map((r) => projectRow(r, select)));
        }

        if (table === 'profiles') {
          if (!service && !verified.ok) return sendJson(res, 401, { code: 'PGRST301', message: 'JWT invalid', details: null, hint: null });
          if (method === 'GET') {
            let rows = service ? [] : [];
            // no stored profile rows needed for current tests; enforce RLS shape
            const idEq = parseEq(url.searchParams.get('id'));
            rows = [];
            if (!service && idEq?.op === 'eq' && idEq.val !== verified.payload.sub) rows = [];
            return sendJson(res, 200, rows.map((r) => projectRow(r, select)));
          }
          if (method === 'POST') {
            if (service) return sendJson(res, 201, []);
            // allow insert own profile
            const body = (await readBody(req)) || {};
            if (body?.id !== verified.payload.sub) return sendJson(res, 403, { code: '42501', message: 'new row violates row-level security policy for table "profiles"', details: null, hint: null });
            return sendJson(res, 201, [body]);
          }
          return sendJson(res, 403, { code: '42501', message: 'permission denied for table profiles', details: null, hint: null });
        }

        if (table === 'grade_records' || table === 'documents' || table === 'document_versions' || table === 'document_metadata' || table === 'sync_runs' || table === 'admin_audit_log' || table === 'import_batches' || table === 'import_file_records' || table === 'student_name_candidate_records') {
          if (!service) return sendJson(res, 403, { code: '42501', message: `permission denied for table ${table}`, details: null, hint: null });
          if (method === 'GET') return sendJson(res, 200, []);
          return sendJson(res, 201, []);
        }

        return sendJson(res, 404, { message: `table not mocked: ${table}` });
      }

      return sendJson(res, 404, { message: 'not found', path: pathname });
    } catch (error) {
      return sendJson(res, 500, { message: error instanceof Error ? error.message : 'mock error' });
    }
  });

  await new Promise((resolve) => server.listen(options.port ?? 0, '127.0.0.1', resolve));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const url = `http://127.0.0.1:${port}`;

  return {
    url,
    port,
    control: { setAnonymousEnabled: (v) => { anonymousEnabled = v; } },
    async close() { await new Promise((resolve, reject) => server.close((err) => err ? reject(err) : resolve())); },
  };
}

function parseArgs(argv) {
  const out = { port: 54399 };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--port' && argv[i + 1]) out.port = Number(argv[i + 1]);
  }
  return out;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  const server = await startMockSupabaseServer({ port: args.port });
  console.log(JSON.stringify({ port: server.port, url: server.url }));
  const shutdown = async () => { await server.close(); process.exit(0); };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
