# Claude Code project instructions

Read these files before implementation:

1. `DECISIONS.md` (canonical decision log, aligned with shipped code)
2. `RELEASE_CHECKLIST.md` (release gates and blockers)
3. `docs/OWNER_DECISIONS.md`
4. `MASTER_PROMPT.md`
5. `docs/BRAND_RESEARCH.md`
6. `docs/NAME_SHORTLIST.md`
7. `docs/VISUAL_IDENTITY.md`
8. `docs/PHOTO_REFERENCE_BOARD.md`
9. `DESIGN.md`
10. `docs/PRODUCT_SPEC.md`
11. `docs/ACCESS_MODEL.md`
12. `docs/NAME_BASED_ACCOUNT_LINKING.md`
13. `docs/SUPABASE_VERCEL_SETUP.md`
14. `docs/VERCEL_HOBBY_TERMS_CHECK.md`
15. `docs/SECURITY_PRIVACY_TUNISIA.md`
16. `docs/DATASET_AUDIT.md`
17. `docs/CONSISTENT_PDF_TEMPLATE.md`
18. `docs/GOOGLE_DRIVE_INGESTION.md`
19. `docs/PDF_EXTRACTION.md`
20. `docs/ARCHITECTURE.md`
21. `docs/DATA_MODEL.md`
22. `docs/NOTIFICATIONS_PWA.md`
23. `docs/ADMIN_OPERATIONS.md`
24. `docs/I18N_ACCESSIBILITY.md`
25. `docs/QA_ACCEPTANCE.md`
26. `docs/IMPLEMENTATION_ROADMAP.md`

Where the specification pack disagrees with shipped code, `DECISIONS.md` is canonical for decisions and `RELEASE_CHECKLIST.md` lists what still blocks release.

## Non-negotiable product constraints

- Working public brand: M-ARK — ISIMM Results (provisional; not legally cleared and not an official institute brand). Use `ISIMM Results` as neutral fallback if clearance fails.
- One source only: the supplied Google Drive root folder.
- Support Preparatory Cycle, Licence, Engineering Cycle and Master.
- English and French; professional light and dark themes.
- Stack: Next.js + TypeScript, Supabase PostgreSQL/Auth, Vercel. The linked Supabase project is `etqhlnkvhyafyrlmroez` (`eu-west-1`) with three migrations applied; `NAME_CLAIM_ENABLED` and `PDF_ROW_EXTRACTION_ENABLED` are inert for live name routes and real candidate names are already present. Tunisian data-protection/international-transfer review and Vercel Hobby terms clarification remain unresolved release blockers (`DECISIONS.md` D5, D9; `RELEASE_CHECKLIST.md`).
- Name-only anonymous Supabase Auth after explicit candidate selection from the extracted name index; no email/password student signup or sign-in flow (`/sign-up` redirects to `/sign-in`). The browser-bound session cannot be recovered by name across devices (`DECISIONS.md` D1).
- No institutional/student identity verification. A name is not a credential or identity proof; anyone who knows a listed name can select it. Each Auth user has one active `self_claimed_unverified` claim; selecting a new candidate revokes the previous, and multiple Auth users may claim the same candidate (no first-claim-wins). Hardened `SECURITY DEFINER` RPCs derive identity solely from `auth.uid()`; direct client writes are denied (`DECISIONS.md` D3). Never represent a claim as verified or private.
- `/api/names/search` is public (no Supabase session needed), server-only, bounded (min 3, max 80 characters, max 15 results, 10 req/min per IP in-memory) and returns allowlisted DTOs only (`DECISIONS.md` D4).
- The standard grade-sheet template is consistent according to the owner. Use one primary parser profile with deterministic validation and quarantine deviations.
- One administrator only: a permanent Supabase Auth user pinned in `ADMIN_USER_ID` (anonymous sessions denied). No admin sign-in UI exists yet; `/admin/import` and `/api/import/*` return 403 until that user authenticates. Server-verified identity using immutable Supabase user UUID or server-managed `app_metadata` (`DECISIONS.md` D8).
- No coefficients, weighted averages, credits, rankings, percentiles, predictions or official academic decisions. **Open conflict / release blocker (`DECISIONS.md` D6):** the linked-name dashboard currently computes descriptive statistics (average, median, highest, lowest, `>= 10` and `< 10` counts) from numeric raw marks only; this conflicts with the owner's "no pass/fail" exclusion and earlier absolute statistics bans. Do not state an absolute implemented ban; confirm the owner's decision before release.
- Preserve source notation: `ABS` is not zero; blank is not zero; unknown is not zero.
- Never extract/store CIN. Never use matricule as the student account identity key.
- Original PDFs remain in Drive. Do not commit or bundle them.
- Never invent programme metadata, subject lists, coefficients, credits, status, dates, counts or statistics. Home shows exact source-derived document and numeric-mark counts when ready, never invented numbers (`DECISIONS.md` D7).
- No production PII in fixtures, logs, screenshots, telemetry or Git.
- RLS on every exposed Supabase table. Supabase secret/service-role key and Drive credentials stay server-side.
- Not implemented as of 2 January 2027 (`DECISIONS.md` D11): service worker/manifest/PWA/Web Push/in-app notification feed, Results Radar, issue reports, admin review queue/Drive sync UI, and account-scoped i18n dictionaries for `ProfileGradesDashboard.tsx` and `AdminImportClient.tsx`. Do not advertise these as working.
- Respect `DESIGN.md` and `docs/VISUAL_IDENTITY.md`; use the proposed architectural-blue / cool-paper / restrained-amber palette. Do not reuse official/third-party institutional logos or external photos without permission. Avoid generic AI-generated visual patterns.

## Engineering behavior

- Work in vertical slices and keep app runnable after each slice.
- Use Next.js App Router and `@supabase/ssr` cookie-backed sessions.
- Validate the current Supabase user server-side before sensitive operations.
- Never trust client-side roles or `user_metadata` for authorization.
- Build RLS policies and tests before real records.
- Keep all server secrets out of browser bundles.
- Validate every PDF row against the common template; quarantine uncertain data.
- Public name search is accent/case-tolerant and bounded; record-to-candidate linking is exact and context-aware via `auth.uid()`-derived RPCs.
- Never merge same-name rows across contexts by fuzzy matching.
- Do not expose global name/grade tables to client direct selects.
- Keep personal routes no-store and out of service-worker/CDN caches.
- Never silently swallow import/parser errors.

## Verification baseline (2 January 2027)

`DECISIONS.md` D12: 61 unit/integration tests pass, 13 Playwright e2e tests pass, typecheck/lint/build pass, 16 live RLS/claim checks pass (`npm run test:rls`), and name-only live login is verified against the linked Supabase project. The visual/accessibility audit still needs a final pass; see `RELEASE_CHECKLIST.md` for remaining release gates.

## Completion requirement

Run tests, lint, type-check, build, RLS integration tests, parser tests, accessibility checks and Playwright visual inspection at 320, 375, 768 and 1440 px in both themes and both languages. Report what was actually executed, all unimplemented or disabled features, the unverified-name risk, legal/hosting gates, and free-tier limits. Do not claim the product is production-ready merely because it compiles or because tests pass.
