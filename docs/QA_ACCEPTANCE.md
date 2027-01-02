# QA, Security and Acceptance Criteria

## 1. Product acceptance

Canonical product decisions: see `../DECISIONS.md` (D1—D12) and `RELEASE_CHECKLIST.md`.

- [ ] Only the configured Google Drive root is indexed.
- [ ] Four programme families are represented without fabricated taxonomy.
- [ ] Name-only sign-in works: visitor explicitly selects an available name candidate, server starts/reuses an anonymous Supabase Auth session, and `/sign-up` redirects to `/sign-in` (no email/password student flow).
- [ ] Name search is based on extracted names from all indexed grade sheets.
- [ ] Name suggestions contain no grades, CIN or matricule.
- [ ] Name claim is explicitly `self_claimed_unverified`.
- [ ] Same candidate can be claimed by more than one account; no first-claim-wins.
- [ ] Duplicate names remain context-separated or are quarantined as ambiguous.
- [ ] Exactly one active `self_claimed_unverified` claim per authenticated Supabase Auth user; selecting a new candidate revokes the previous active claim; user can clear selection.
- [ ] Account dashboard displays only rows associated with that account's active selected candidate (not multiple candidates).
- [ ] Every grade row shows source document/version/page/row provenance.
- [ ] Dashboard descriptive statistics (if enabled by owner decision D6) are computed only from numeric raw marks of the selected candidate: average/median/highest/lowest and >=10/<10 counts; no coefficients, weighted averages, credits, rankings, percentiles, predictions, or official academic decisions. **Open owner conflict/release blocker:** owner exclusion forbids pass/fail and earlier docs banned averages/statistics — do not mark as accepted until D6 is resolved.
- [ ] English and French interface strings are complete (including account/admin inline strings; see D11).
- [ ] Light and dark themes work.

## 2. Data quality

- [ ] Single primary parser `ISIMM_STANDARD_GRADE_SHEET_V1` handles the confirmed common template.
- [ ] Parser checks headers/columns/page layout and quarantines deviations.
- [ ] CIN is not extracted/persisted/logged/indexed.
- [ ] Raw first/family/full names preserved for name search, subject to release approval.
- [ ] Matricule is not used as profile key.
- [ ] Raw grade notation preserved.
- [ ] `ABS`, blank, dash, numeric zero and unparsed values are distinct.
- [ ] Unknown dates remain unknown.
- [ ] Folder-semester and PDF-semester are separate.
- [ ] No fuzzy identity merging.
- [ ] Same name in unrelated contexts is not globally merged.
- [ ] Every published row has document ID, version, page and source row pointer.
- [ ] Reprocessing same version is idempotent.
- [ ] Changed source file creates a new version and review path.

## 3. Auth, account claim and RLS

- [ ] Name-only entry starts (or reuses) an anonymous Supabase session only after explicit candidate selection (D1).
- [ ] UI clearly explains that a name does not prove identity and can be impersonated, and that the session is browser-local / not recoverable by name on another browser or after sign-out.
- [ ] `/api/names/search` is public (no existing session required for sign-in), server-only service-role, min query length 3, max 80 chars, max 15 results, 10 req/min per IP in-memory best-effort rate limit; response is allowlisted DTO only (D4).
- [ ] No global candidate table can be selected directly by clients; direct client writes to `profile_name_claims` denied; candidate/grade/document tables have no anon/authenticated grants (D3).
- [ ] Claim rows are managed only by hardened `SECURITY DEFINER` RPCs (`select_name_candidate`, `clear_name_candidate_selection`, `get_my_selected_candidate`) deriving identity from `auth.uid()` only; clients cannot mark claims verified.
- [ ] Two different accounts can claim the same name candidate.
- [ ] One user cannot read another user's profile, claims, preferences or notifications.
- [ ] One user can see only rows for their own active selected candidate.
- [ ] Tests explicitly demonstrate that name claims are unverified and can be impersonated; product notice is visible.
- [ ] Admin access requires a permanent Supabase Auth user pinned in `ADMIN_USER_ID` (or server-managed app_metadata role); anonymous sessions denied; no admin sign-in UI in app (D8).
- [ ] Admin role cannot be self-assigned through `user_metadata`.
- [ ] Service/secret key never appears in browser bundles or responses.

## 4. Security and privacy

- [ ] Scope of Drive permission covers extraction, name search, storage and display.
- [ ] Tunisian data-protection and international-transfer position reviewed (release gate; unresolved per D5).
- [ ] Supabase region and Vercel function region recorded (linked project: etqhlnkvhyafyrlmroez, eu-west-1; D9). Confirm Vercel function region after deployment.
- [ ] Vercel Hobby non-commercial eligibility and terms clarification confirmed in writing before real student data is processed (release gate; unresolved per D5).
- [ ] Private routes use `Cache-Control: private, no-store`.
- [ ] Student data is not service-worker/CDN cached (no service worker implemented yet; D11).
- [ ] Names/marks absent from URLs, analytics, logs, session replay and push payloads.
- [ ] Rate limits and abuse handling tested (name search is per-process in-memory best-effort on Vercel; D4).
- [ ] No CIN stored anywhere.
- [ ] Privacy notice describes self-claim limitations, browser-local anonymous session limitations, and data source.
- [ ] Account deletion, claim revocation, correction and takedown process tested.
- [ ] `NAME_CLAIM_ENABLED` / `PDF_ROW_EXTRACTION_ENABLED` are not treated as runtime safety gates for live name search/claim (D5); real-data gates are enforced by release process.

## 5. Notifications (NOT IMPLEMENTED — D11)

Status: specified only. No service worker, web manifest, installable PWA, Web Push/VAPID, in-app notification feed, or follow preferences are implemented in `src/` as of 2 January 2027. Keep all items below unchecked until implemented and verified.

- [ ] In-app events are account-scoped.
- [ ] Preferences are account-scoped.
- [ ] Browser push requires explicit opt-in.
- [ ] Push payload contains no student name, mark or identifier.
- [ ] Expired subscription is removed/disabled.
- [ ] User can unsubscribe.

## 6. Design and accessibility

- [ ] `DESIGN.md` is followed.
- [ ] No generic AI landing-page pattern, fake statistics or fake testimonials.
- [ ] Dark/light tested.
- [ ] Keyboard-only navigation works.
- [ ] Focus is visible and unobscured.
- [ ] WCAG 2.2 AA contrast target.
- [ ] Reduced motion works.
- [ ] English and French complete.
- [ ] Playwright at 320, 375, 768 and 1440 px.
- [ ] No horizontal overflow on core mobile routes.

## 7. Unit and integration tests

Shipped baseline (D12): 61 unit/integration tests pass (11 files), including the name-only auth integration suite with a mock Supabase Auth/PostgREST server; 13 Playwright e2e tests pass.

Target coverage (keep unimplemented areas unchecked; see D11):

- Drive folder recursion, pagination and resource-key handling (not implemented).
- Content hash/document versioning.
- Standard PDF header/column recognition and row geometry.
- Name extraction and accent-insensitive search normalization.
- Candidate grouping with duplicate names and programme/level/cohort contexts.
- One active `self_claimed_unverified` claim per Auth user; selecting a new candidate revokes previous; same candidate claimable by two accounts (D3).
- User cannot claim/edit another user's profile/claim row; direct client writes denied (D3).
- User cannot read another user's notification/preferences (not implemented; D11).
- Parser raw grade-state classifications.
- Admin review and corrected candidate mapping audit (review queue UI not implemented; D11).
- Notification subscription and unsubscribe (not implemented; D11).
- Sync duplicate/idempotency/change/deletion/inaccessibility (Drive sync not implemented; D11).
- Name-only anonymous sign-in, public `/api/names/search` bounds/rate limit/allowlisted DTOs, and `/sign-up` redirect (D1/D4; no email/password, email-confirmation or password-recovery student flow).

## 8. Visual testing

Use Playwright in a real browser for implemented surfaces:

- home/archive;
- name-only sign-in search and candidate picker;
- duplicate-name candidate context;
- self-claim warning / unverified notice;
- sign-in flow (`/sign-up` redirect behavior);
- linked-record dashboard (selected candidate only);
- archive search results;
- document detail;
- loading, empty, error, stale and offline states;
- EN/FR and light/dark.

Not implemented yet (do not mark passed; D11): notification feed/settings, admin review queue UI, Drive sync UI, dry-run preview UI, issue-report form, Results Radar.

Test 320px, 375px, 768px and 1440px.

## 9. Release report

Every release report must state actual tests run, tests not run, open bugs, feature flags, sync freshness, legal/hosting gate status, self-claim limitations, free-tier quotas and known extraction limitations. Never claim production-ready unless the release gates pass.

## 10. Verification baseline (actual, 2 January 2027 — not a production release)

Verified (per DECISIONS.md D12):

- `npm test`: 61 unit/integration tests pass (11 files), including name-only auth integration with a mock Supabase Auth/PostgREST server.
- `npm run typecheck`, `npm run lint`, and `npm run build`: pass.
- Playwright e2e: 13 tests pass.
- `RUN_RLS_INTEGRATION_TESTS=true RLS_TEST_ALLOW_REMOTE=true npm run test:rls`: 16 live RLS/claim checks pass.
- Live browser check against linked Supabase project: selecting a hash-derived candidate ID (`51863813-bc9a-34d8-5257-77356103b0bc`, "AKROUT AHMED") creates an anonymous session, stores one `self_claimed_unverified` claim, and renders `/account` with the selected name and descriptive dashboard.
- `npx supabase migration list`: all 3 migrations match local and remote (project `etqhlnkvhyafyrlmroez`, eu-west-1).

Not yet run / not claimed:

- Visual/accessibility audit across 320/375/768/1440 px in EN/FR and light/dark.
- End-to-end real grade-sheet ingestion against production Drive source (blocked by legal/privacy/source-permission/hosting gates; D5).

Known limitations / blockers:

- Local archive fixture contains course manuals, not grade sheets; real name candidates/grade records require compliant grade-sheet source. See `DATASET_IMPORT_AUDIT.md` and `NAME_EXTRACTION.md`.
- `NAME_CLAIM_ENABLED` / `PDF_ROW_EXTRACTION_ENABLED` are inert for live name search/claim (D5); real-data gates remain unresolved.
- D6 dashboard statistics/pass-fail threshold conflict with owner exclusion is unresolved.
- D11 features remain unimplemented (service worker/manifest/PWA/Web Push/notification feed, Results Radar, issue reports, admin review queue/Drive sync UI/dry-run preview UI, account/admin i18n dictionary extraction).
