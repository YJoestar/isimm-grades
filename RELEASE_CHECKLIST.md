# Release Checklist — M-ARK / ISIMM Results

**Status (2 January 2027): NOT cleared for real-data release.** The linked Supabase project `etqhlnkvhyafyrlmroez` (`eu-west-1`) already contains real candidate names and serves the name-only sign-in flow; `NAME_CLAIM_ENABLED` and `PDF_ROW_EXTRACTION_ENABLED` are inert for those routes (`DECISIONS.md` D5). Do not treat feature flags or a successful build as a legal, privacy or product gate.

## Blockers — must be resolved before real-data launch

- [ ] **D6 — Owner decision on descriptive statistics.** `src/lib/analytics/profile-grades.ts` and `src/app/account/ProfileGradesDashboard.tsx` compute average, median, highest, lowest, and `>= 10` / `< 10` counts ("Pass (>= 10)" / "Below 10") from numeric `grade_raw_text` of the selected candidate. `docs/OWNER_DECISIONS.md` §"Explicit exclusions" forbids pass/fail/validation. Owner must choose: (a) keep descriptive statistics including threshold counts, (b) remove threshold counts, or (c) remove all averages/statistics. Update code, copy, `DECISIONS.md` and docs accordingly.
- [ ] **Source permission scope.** Written confirmation that the single Drive folder `11cky-THcM5WZzZ633otzWXkag0-LZRqj` may be indexed, names/marks stored in Supabase, and shown to anonymous visitors who know a name. See `docs/SECURITY_PRIVACY_TUNISIA.md`.
- [ ] **Tunisian data-protection and international-transfer review.** Review of personal-data processing and transfers to Supabase (`eu-west-1`), Vercel and GitHub/subprocessors, including lawful basis, retention, notice, and any INPDP requirements. See `docs/SECURITY_PRIVACY_TUNISIA.md`.
- [ ] **Vercel Hobby terms clarification.** Written compatibility review of personal/non-commercial use and `Your Content` / third-party-benefit clauses before real student names or marks are processed through Vercel Hobby. See `docs/VERCEL_HOBBY_TERMS_CHECK.md`.
- [ ] **M-ARK trademark / naming clearance.** Complete `docs/NAME_SHORTLIST.md` checks or switch to the neutral descriptor `ISIMM Results`; no public launch, domain purchase or official-affiliation claim before clearance.
- [ ] **Admin sign-in path.** Admin access requires a permanent Supabase Auth user pinned in `ADMIN_USER_ID` (anonymous sessions are denied). Provide a dedicated, server-verified admin sign-in flow and confirm MFA where supported; `/admin/import` and `/api/import/*` return 403 until then (`DECISIONS.md` D8).

## Verification status (2 January 2027)

- [x] `npm test` — 61 unit/integration tests pass (11 files), including the login bug regression coverage for hash-derived UUIDs.
- [x] `npm run typecheck` — pass.
- [x] `npm run lint` — pass.
- [x] `npx playwright test` — 13 e2e tests pass (name-only sign-in happy/negative/admin-denial, desktop and mobile results, theme/i18n).
- [x] Live browser login against linked Supabase: selecting hash-derived candidate `51863813-bc9a-34d8-5257-77356103b0bc` ("AKROUT AHMED") creates an anonymous session, stores one `self_claimed_unverified` claim, and renders `/account` with the selected name and dashboard.
- [x] `npx supabase migration list` — all 3 local migrations match remote.
- [x] `npm run build` — production build passes after latest fixes.
- [x] `RUN_RLS_INTEGRATION_TESTS=true RLS_TEST_ALLOW_REMOTE=true npm run test:rls` — 16 live RLS/claim checks pass.
- [ ] Visual and accessibility audit at 320 / 375 / 768 / 1440 px in EN/FR and light/dark, including keyboard and reduced-motion checks.
- [ ] Clean up anonymous test Auth users created during live login probing.

## Known gaps and hardening items (not launch blockers unless required by owner)

- [ ] Shared rate limiter for `/api/names/search`; current 10 req/min per-IP limit is in-memory per process (`src/lib/auth/rate-limit.ts`).
- [ ] Account-scoped i18n dictionaries for `ProfileGradesDashboard.tsx` and `AdminImportClient.tsx` (`docs/I18N_ACCESSIBILITY.md`, `DECISIONS.md` D11).
- [ ] Specified but unimplemented: service worker / web manifest / installable PWA / Web Push / in-app notification feed, Results Radar, "Report an issue", admin review queue / Drive sync UI / dry-run preview UI. Keep the corresponding `docs/QA_ACCEPTANCE.md` boxes unchecked.
- [ ] Re-check provider quotas, regions and terms before deployment (`docs/RESEARCH_SOURCES.md`, `docs/FREE_HOSTING_DEPLOYMENT.md`).

## Honest disclosure requirements for any public copy

- Independent student project, not an official ISIMM or University of Monastir service; original Google Drive PDF remains the source of truth.
- M-ARK is provisional and not trademark-cleared or endorsed.
- Name-only access does not verify identity; anyone who knows a listed name can select it, and the session is tied to that browser.
- No CIN is extracted or stored; matricule is never used as an account identity key.
- Archive may be incomplete; raw source notation is preserved (`ABS`, blank and dash are never zero).
