# QA, Security and Acceptance Criteria

## 1. Product acceptance

- [ ] Only the configured Google Drive root is indexed.
- [ ] Four programme families are represented without fabricated taxonomy.
- [ ] Students can sign up/sign in through Supabase Auth.
- [ ] Name search is based on extracted names from all indexed grade sheets.
- [ ] Name suggestions contain no grades, CIN or matricule.
- [ ] Name claim is explicitly `self_claimed_unverified`.
- [ ] Same candidate can be claimed by more than one account; no first-claim-wins.
- [ ] Duplicate names remain context-separated or are quarantined as ambiguous.
- [ ] Account dashboard displays only rows associated with that account's selected candidate groups.
- [ ] Every grade row shows source document/version/page/row provenance.
- [ ] No academic calculation, estimate, ranking or aggregate is present.
- [ ] English and French interface strings are complete.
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

- [ ] Name-only entry starts an anonymous Supabase session for an available candidate.
- [ ] UI clearly explains that a name does not prove identity and can be impersonated.
- [ ] Search is rate-limited, minimum length constrained and returns a bounded list.
- [ ] No global candidate table can be selected directly by clients.
- [ ] Claim rows belong to `auth.uid()` and cannot be marked verified by clients.
- [ ] Two different accounts can claim the same name candidate.
- [ ] One user cannot read another user's profile, claims, preferences or notifications.
- [ ] One user can see only rows for their own selected candidate groups.
- [ ] Tests explicitly demonstrate that name claims are unverified and can be impersonated; product notice is visible.
- [ ] Admin role cannot be self-assigned through `user_metadata`.
- [ ] Service/secret key never appears in browser bundles or responses.

## 4. Security and privacy

- [ ] Scope of Drive permission covers extraction, name search, storage and display.
- [ ] Tunisian data-protection and international-transfer position reviewed.
- [ ] Supabase region and Vercel function region recorded.
- [ ] Vercel Hobby non-commercial eligibility confirmed.
- [ ] Private routes use `Cache-Control: private, no-store`.
- [ ] Student data is not service-worker/CDN cached.
- [ ] Names/marks absent from URLs, analytics, logs, session replay and push payloads.
- [ ] Rate limits and abuse handling tested.
- [ ] No CIN stored anywhere.
- [ ] Privacy notice describes self-claim limitations and data source.
- [ ] Account deletion, claim revocation, correction and takedown process tested.

## 5. Notifications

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

- Drive folder recursion, pagination and resource-key handling.
- Content hash/document versioning.
- Standard PDF header/column recognition and row geometry.
- Name extraction and accent-insensitive search normalization.
- Candidate grouping with duplicate names and programme/level/cohort contexts.
- Same candidate self-claimed by two accounts.
- User cannot claim/edit another user's profile/claim row.
- User cannot read another user's notification/preferences.
- Parser raw grade-state classifications.
- Admin review and corrected candidate mapping audit.
- Notification subscription and unsubscribe.
- Sync duplicate/idempotency/change/deletion/inaccessibility.
- Auth no-confirm configuration behavior and password recovery limits.

## 8. Visual testing

Use Playwright in a real browser for:

- home/archive;
- name onboarding search;
- duplicate-name candidate picker;
- self-claim warning;
- signup/sign-in;
- linked-record dashboard;
- archive search results;
- document detail;
- notification feed/settings;
- admin review queue;
- loading, empty, error, stale and offline states;
- EN/FR and light/dark.

Test 320px, 375px, 768px and 1440px.

## 9. Release report

Every release report must state actual tests run, tests not run, open bugs, feature flags, sync freshness, legal/hosting gate status, self-claim limitations, free-tier quotas and known extraction limitations. Never claim production-ready unless the release gates pass.

## 10. Phase verification (actual, 2026-12-31)

Verification performed for the local ingestion simulation and name-selection flow (not a production release):

- TypeScript typecheck (`tsc --noEmit`): pass.
- ESLint (`eslint .`): pass (no errors).
- Vitest (`vitest run`): 28 tests across 7 files, all passing.
- Production build (`next build`): success; routes include `/admin/import`, `/name-select`, `/api/import/{run,history,retry}`, `/api/names/{search,claim}`.
- Ingestion dry run (`src/ingestion/cli.py`): 3 PDFs discovered, all classified `review_required` (course manuals, no grade-sheet structure), 366 name-like hits (all false positives), 0 grade rows. Safe quarantine confirmed.

Not yet run / not claimed:

- RLS verification against a live Supabase instance (`node scripts/verify-rls.mjs`) requires credentials and a seeded DB; not run in this pass.
- End-to-end real grade-sheet ingestion and real name search require the production source and privacy/source-permission/hosting gates to pass.
- Playwright browser flows have not been executed in this pass.

Known dataset limitation: the local archive contains course manuals, not grade sheets. Real name candidates and grade records must come from the compliant source before the `/name-select` flow can be shown with real data. See DATASET_IMPORT_AUDIT.md and NAME_EXTRACTION.md.

Every release report must state actual tests run, tests not run, open bugs, feature flags, sync freshness, legal/hosting gate status, self-claim limitations, free-tier quotas and known extraction limitations. Never claim production-ready unless the release gates pass.
