# DECISIONS — M-ARK / ISIMM Results

**Status:** Living technical and product decision log, aligned with the code and migrations present on 2 January 2027.  
**Authority:** `docs/OWNER_DECISIONS.md` records owner-confirmed requirements. Where the shipped implementation resolves an earlier ambiguity, that resolution is recorded here; any change to a locked owner decision requires explicit owner approval.

---

## D1 — Name-only anonymous login (current auth model)

**Decision:** A visitor explicitly selects one available name candidate from the bounded search suggestions; the server then starts (or reuses) an anonymous Supabase Auth session via `supabase.auth.signInAnonymously()` and immediately associates the selected candidate through the `select_name_candidate` RPC. No email, password, OTP, or sign-up flow is used by the application (`/sign-up` redirects to `/sign-in`).

**Why:** The owner's "Product interpretation of 'login by searching your name'" section in `docs/OWNER_DECISIONS.md` specifies this flow. It is deliberately low-friction and impersonable: a name is not a credential or identity proof.

**Supersedes:** Earlier email/password wording in `OWNER_DECISIONS.md` §"Student account and name association" (lines about email confirmation and "Do not use name-only authentication") and in `MASTER_PROMPT.md`, `CLAUDE.md`, `DECISIONS_TEMPLATE.md`, `docs/PRODUCT_SPEC.md`, `docs/NAME_BASED_ACCOUNT_LINKING.md`, `docs/SUPABASE_VERCEL_SETUP.md`. That wording is retained only as historical context; do not implement a parallel email/password student flow without a new owner decision.

**Implementation:** `src/app/auth/actions.ts`, `src/app/auth/AuthForm.tsx`, `src/components/CandidateSearchPicker.tsx`, `src/lib/auth/auth-errors.ts`.

**Risk / disclosure:** Anyone who knows a listed name can start a session and select the same candidate. The session lives in that browser's Supabase auth cookies and cannot be recovered by name on another browser or after sign-out. This must stay visible in product copy.

---

## D2 — Candidate IDs are arbitrary PostgreSQL UUID strings

**Decision:** Validate candidate IDs only as 8-4-4-4-12 hexadecimal strings (`/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i`), not as RFC 4122 v1–v5 with `[89ab]` variant.

**Why (login bug, fixed 2 January 2027):** The seeded `student_name_candidates` table contains hash-derived UUIDs such as `51863813-bc9a-34d8-5257-77356103b0bc` (919 of the first 1000 rows have a non-RFC-4122 variant nibble). PostgreSQL accepts these as `uuid`, but the previous strict `isValidUuid()` regex rejected ~92% of real candidate IDs. Selecting those names silently took the unlinked fallback path, producing an active session with "No name selected yet" instead of the selected student's records.

**Implementation:** `src/lib/auth/name-login.ts` (`isValidUuid`, `readCandidateId`), covered by `tests/unit/auth-name-login.test.ts`.

---

## D3 — One active self-claimed candidate per anonymous session

**Decision:** Each Supabase Auth user (anonymous or permanent) has **one active** `self_claimed_unverified` claim at a time. Selecting a new candidate revokes the previous active row; multiple distinct Auth users may still claim the same candidate (no first-claim-wins). Users can clear their own selection.

**Supersedes:** Earlier multi-candidate-per-account wording in `docs/ACCESS_MODEL.md`, `docs/NAME_BASED_ACCOUNT_LINKING.md`, `docs/DATA_MODEL.md`, `docs/PRODUCT_SPEC.md`, `docs/QA_ACCEPTANCE.md`, and `MASTER_PROMPT.md`.

**Implementation:** `supabase/migrations/20261231195115_name_only_session_claims_grants.sql` defines `select_name_candidate(uuid)`, `clear_name_candidate_selection()`, `get_my_selected_candidate()` as `SECURITY DEFINER` functions with `set search_path = ''`, fully qualified names, revoked default `public`/`anon` execute, and execute granted only to `authenticated`. All three derive identity solely from `auth.uid()` and accept no `user_id` argument. Direct client INSERT/UPDATE/DELETE on `profile_name_claims` is denied; `anon`/`authenticated` have no grants on `student_name_candidates`, `student_name_candidate_records`, `grade_records`, or document tables. Verified by `scripts/verify-rls.mjs`.

**Why SECURITY DEFINER is allowed here:** `docs/SUPABASE_VERCEL_SETUP.md`, `docs/ARCHITECTURE.md`, `docs/DATA_MODEL.md` and `docs/NAME_BASED_ACCOUNT_LINKING.md` discourage convenience `SECURITY DEFINER` functions. These three RPCs are the reviewed exception: they are required to atomically enforce single-active-selection and to read the private candidate index without granting broad PostgREST table access, and they follow the Supabase hardening guidance.

---

## D4 — Name search is a public, bounded server endpoint

**Decision:** `/api/names/search` does **not** require an existing Supabase session, because name-only sign-in has not started a session yet. It is a server-only endpoint using `createServiceRoleClient()` with minimum query length 3, maximum 80 characters, at most 15 results, and an in-memory rate limit of 10 requests/minute per client IP (default values from `src/lib/auth/name-login.ts` and `.env.example`). Responses are allowlisted DTOs: `id`, `displayName`, `programmeFamilyId`, `programmeLabelEn`, `programmeLabelFr`, `levelLabel`, `cohortContext`, `groupContext`. Never return `normalized_full_name`, `source_row_count`, marks, CIN, or matricule.

**Supersedes:** "Search endpoint requires a valid Supabase session" in `MASTER_PROMPT.md`, `docs/PRODUCT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/NAME_BASED_ACCOUNT_LINKING.md`, `docs/SUPABASE_VERCEL_SETUP.md`, `docs/SECURITY_PRIVACY_TUNISIA.md`, and `docs/NAME_EXTRACTION.md`. `docs/ACCESS_MODEL.md` §3 already described public search.

**Risk:** Rate limiting is per-process in-memory (`src/lib/auth/rate-limit.ts`); on horizontally scaled Vercel functions it is best-effort per instance. A shared limiter is an open hardening item.

---

## D5 — Feature flags and the real-data gate

**Decision:** `/api/names/search` and `/api/names/claim` are intentionally **decoupled** from `NAME_CLAIM_ENABLED` so name-only entry works. `NAME_CLAIM_ENABLED`, `PDF_ROW_EXTRACTION_ENABLED`, and `BROWSER_PUSH_ENABLED` in `.env.example` are therefore **not** an effective runtime safety gate for live name search/claims. `PUBLIC_ARCHIVE_ENABLED` gates the archive routes, `ADMIN_SYNC_ENABLED` gates admin import (bypassed only in `NEXT_PUBLIC_VERCEL_ENV=development`), and push is not implemented.

**Consequence:** The linked Supabase project already contains real candidate names and a serving name-search/claim flow. Real-data authorization, Tunisian data-protection/international-transfer review, and Vercel Hobby terms clarification in `docs/SECURITY_PRIVACY_TUNISIA.md` and `docs/VERCEL_HOBBY_TERMS_CHECK.md` remain **unresolved release gates**, not optional documentation. Do not describe those flags as protecting production from real student data.

---

## D6 — Descriptive statistics on the linked-name dashboard

**Decision (current implementation):** `src/lib/analytics/profile-grades.ts` and `src/app/account/ProfileGradesDashboard.tsx` compute, from numeric `grade_raw_text` entries of the selected candidate only: average, median, highest, lowest, and counts of entries `>= 10` and `< 10` (labelled "Pass (>= 10)" / "Below 10" in EN and "Validé (>= 10)" / "En dessous de 10" in FR). Raw notation (`ABS`, blank, dash, `0`) is never converted. No coefficients, weighted averages, credits, rankings, percentiles, predictions, or official academic decisions are computed.

**Conflict to resolve with owner:** `docs/OWNER_DECISIONS.md` §"Explicit exclusions" forbids "validation, pass/fail" and `MASTER_PROMPT.md` / `DESIGN.md` / `README.md` / `CLAUDE.md` still state an absolute ban on averages and statistics. Later commits (`709c454`, `51eaf79`) added descriptive analytics and updated `docs/ACCESS_MODEL.md` §5 and `docs/NAME_BASED_ACCOUNT_LINKING.md` §7 to allow them. **Open question:** confirm with the owner whether to (a) keep descriptive statistics including the `>= 10` threshold counts, or (b) remove the threshold counts (and possibly all averages) to restore the absolute exclusion. Until confirmed, `RELEASE_CHECKLIST.md` keeps this as a blocker.

---

## D7 — Exact live counts on the home page

**Decision:** `src/app/HomeClient.tsx` shows exact document and numeric-mark counts computed from Supabase by `src/lib/analytics/summary.ts` when `summary.status === 'ready'`, with no synthetic or invented numbers. Older copy in `DESIGN.md` ("Do not invent indexed-document counts") and `docs/VISUAL_IDENTITY.md` ("Do not display unverified document counts") refers to invented counts; exact source-derived counts are permitted, provided the data-protection gate is cleared.

---

## D8 — Admin identity is a permanent Supabase Auth user

**Decision:** `src/lib/auth/admin.ts` denies admin access to anonymous sessions (`user.is_anonymous === true` or `app_metadata.provider === 'anonymous'`). Admin access requires a permanent Supabase Auth user (created in the Supabase Dashboard) whose immutable UUID is pinned in `ADMIN_USER_ID`, or a server-managed `app_metadata` role. Because the app has no email/password sign-in path, the administrator currently signs in through a Supabase-provided auth flow/dashboard session or a future dedicated admin sign-in; `/admin/import` and `/api/import/*` will return 403 until that permanent admin user is authenticated.

---

## D9 — Supabase project, migrations and environment

**Decision:** The linked Supabase project is `etqhlnkvhyafyrlmroez` (region `eu-west-1`, not the Paris `eu-west-3` recommendation in `docs/SUPABASE_VERCEL_SETUP.md`). All three local migrations are applied remotely:

1. `20261230000001_foundation.sql`
2. `20261230000002_import_tracking.sql`
3. `20261231195115_name_only_session_claims_grants.sql` (grant repair + hardened RPCs)

Migration 2 revoked all `anon`/`authenticated` table grants from migration 1; migration 3 restores only the minimal read grants (`programme_families`, `academic_levels`) and owner-scoped profile/claim/notification grants. Do not reapply migration 1 grants. `supabase/.temp/` is local CLI link metadata and is gitignored.

---

## D10 — Next.js 16 proxy and development origin

**Decision:** Session refresh/no-store headers run in `src/proxy.ts` (Next.js 16 proxy convention). `next.config.ts` sets `allowedDevOrigins: ['127.0.0.1']` so local dev servers opened through `127.0.0.1` (including Playwright's `baseURL`) can load client bundles; without it Next.js 16 blocks `/_next/hmr` and client JS, leaving the name search and sign-in form unhydrated.

---

## D11 — Specified but not implemented

The following capabilities are documented in the spec pack but have no implementation in `src/` as of 2 January 2027, and are **not** advertised as working in-product:

- Service worker, web manifest, installable PWA, Web Push/VAPID, in-app notification feed and follow preferences (`docs/NOTIFICATIONS_PWA.md`).
- Results Radar event feed (`docs/PRODUCT_SPEC.md`).
- "Report an issue" form (`docs/PRODUCT_SPEC.md`).
- Admin review queue, Drive metadata sync UI, dry-run/preview UI (`docs/ADMIN_OPERATIONS.md`); only `/admin/import` with run/history/retry API routes exists.
- Account-scoped i18n dictionaries for `ProfileGradesDashboard.tsx` and `AdminImportClient.tsx` (those components currently hold inline EN/FR or English-only strings; see `docs/I18N_ACCESSIBILITY.md`).

Do not mark the corresponding `docs/QA_ACCEPTANCE.md` checkboxes as passed.

---

## D12 — Verification baseline (2 January 2027)

- `npm test`: 61 unit/integration tests pass (11 files), including the name-only auth integration suite with a mock Supabase Auth/PostgREST server.
- `npx playwright test`: 13 e2e tests pass (name-only auth happy/negative/admin-denial, desktop and mobile results, theme/i18n).
- `npm run typecheck`, `npm run lint`, and `npm run build`: pass.
- `RUN_RLS_INTEGRATION_TESTS=true RLS_TEST_ALLOW_REMOTE=true npm run test:rls`: 16 live RLS/claim checks pass against the linked project.
- Live browser check against the linked Supabase project: selecting a hash-derived candidate ID (`51863813-bc9a-34d8-5257-77356103b0bc`, "AKROUT AHMED") now creates an anonymous session, stores one `self_claimed_unverified` claim, and renders `/account` with the selected name and descriptive dashboard (previously "No name selected yet").
- `npx supabase migration list`: all 3 migrations match local and remote.
- Remaining: visual/accessibility audit across 320/375/768/1440 px in EN/FR and light/dark, cleanup of temporary anonymous test users, and the release blockers in `RELEASE_CHECKLIST.md`.
