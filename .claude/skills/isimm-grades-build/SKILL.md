---
name: isimm-grades-build
description: Build and modify ISIMM Grades according to its Supabase/Vercel architecture, name-claim model, PDF source fidelity, privacy and design requirements.
---

# M-ARK / ISIMM Results Build Skill

Before making changes, read `DECISIONS.md` (canonical decision log), `RELEASE_CHECKLIST.md` (release gates), `MASTER_PROMPT.md`, `DESIGN.md`, `docs/BRAND_RESEARCH.md`, `docs/NAME_SHORTLIST.md`, `docs/VISUAL_IDENTITY.md`, `docs/PHOTO_REFERENCE_BOARD.md`, and the relevant docs in `docs/`, especially `OWNER_DECISIONS.md`, `NAME_BASED_ACCOUNT_LINKING.md`, `SUPABASE_VERCEL_SETUP.md`, `VERCEL_HOBBY_TERMS_CHECK.md`, `CONSISTENT_PDF_TEMPLATE.md`, `ACCESS_MODEL.md` and `SECURITY_PRIVACY_TUNISIA.md`. Where older spec docs conflict with shipped code, follow `DECISIONS.md`.

## Always enforce

- Only the configured Google Drive folder is a data source.
- Support Preparatory Cycle, Licence, Engineering Cycle and Master.
- English/French, light/dark and responsive layouts are first-class. Account-scoped i18n dictionaries for `ProfileGradesDashboard.tsx` and `AdminImportClient.tsx` are not implemented (`DECISIONS.md` D11).
- Stack: Next.js App Router + TypeScript, Supabase PostgreSQL/Auth, Vercel. Linked project `etqhlnkvhyafyrlmroez` in `eu-west-1` with three migrations applied (`DECISIONS.md` D9). `NAME_CLAIM_ENABLED` and `PDF_ROW_EXTRACTION_ENABLED` are inert for live name routes and real candidate names are already present; Tunisian privacy/transfer review and written Vercel Hobby terms clarification remain unresolved release blockers (`DECISIONS.md` D5, `RELEASE_CHECKLIST.md`).
- Name-only anonymous Supabase Auth after explicit candidate selection from public bounded name search (`/api/names/search`: no session needed, min 3, max 80, max 15 results, 10 req/min per IP in-memory, allowlisted DTOs only). No email/password student signup or sign-in flow; `/sign-up` redirects to `/sign-in` (`DECISIONS.md` D1, D4).
- No institutional/student identity verification. A name is not a credential or identity proof; anyone who knows a listed name can select it. Each Auth user has one active `self_claimed_unverified` claim; selecting a new candidate revokes the previous, and multiple Auth users may claim the same candidate (no first-claim-wins). Hardened `SECURITY DEFINER` claim RPCs derive identity solely from `auth.uid()`; direct client writes are denied (`DECISIONS.md` D3). Never claim the account proves the user is that student.
- Use one primary parser profile `ISIMM_STANDARD_GRADE_SHEET_V1` for the owner-confirmed consistent logical PDF format; validate headers/rows and quarantine deviations.
- No coefficients, weighted averages, credits, rankings, percentiles, predictions or official academic decisions. **Open conflict / release blocker (`DECISIONS.md` D6):** the linked-name dashboard currently computes descriptive statistics (average, median, highest, lowest, `>= 10` and `< 10` counts) from numeric raw marks only; these conflict with the owner's "no pass/fail" exclusion and await an owner decision.
- Every displayed record points to a source document version, page and row. Home shows exact source-derived document/numeric-mark counts when ready, never invented counts (`DECISIONS.md` D7).
- `ABS`, blank, dash and numeric zero remain distinct.
- Never extract/store CIN. Do not use matricule as account identity.
- Never fuzzy-merge people or combine same names across unrelated programme/level/cohort contexts.
- Supabase RLS on every exposed table. No unrestricted client access to candidate or grade tables.
- Validate Supabase sessions server-side. Never expose secret/service-role or Drive keys to the browser.
- Admin role requires a permanent Supabase Auth user pinned in `ADMIN_USER_ID` (or server-managed `app_metadata` role); anonymous sessions are denied, no admin sign-in UI exists yet, and `/admin/import` and `/api/import/*` return 403 until authenticated (`DECISIONS.md` D8).
- No raw PDFs or real student data in Git/fixtures/screenshots.
- Do not cache personal records; no names/marks/identifiers in URLs/logs/analytics/push payloads.
- Respect `DESIGN.md` and `docs/VISUAL_IDENTITY.md`; M-ARK is provisional; no generic SaaS template; never copy official institute/university logos or use photos without permission.
- Not implemented (`DECISIONS.md` D11; do not advertise as working): service worker/manifest/PWA/Web Push/in-app notification feed, Results Radar, issue reports, admin review queue/Drive sync UI.

## Work method

1. State the intended change and which requirements it touches.
2. Inspect current code and related tests.
3. Implement the smallest coherent slice.
4. Add/adjust unit, RLS and integration tests.
5. Run lint, type-check, tests and build.
6. Report actual results, limitations and gates still disabled.

## Stop conditions

Stop before treating real personal data as cleared for release if the Tunisian privacy/transfer gate or Vercel Hobby terms gate has not been documented as passed (`DECISIONS.md` D5; `RELEASE_CHECKLIST.md`). Remember that `NAME_CLAIM_ENABLED` / `PDF_ROW_EXTRACTION_ENABLED` do not gate live name routes and the linked project already contains real candidate names. Resolve the owner decision on dashboard descriptive statistics / `>= 10` threshold counts before release (`DECISIONS.md` D6). Stop before adding persistent push storage if legal/data-region requirements remain unresolved. Never represent self-claimed names as verified identities or claim unimplemented features work. Never invent official grading rules.

Current verification baseline (`DECISIONS.md` D12): 61 unit/integration tests and 13 Playwright e2e tests pass, typecheck/lint/build pass, 16 live RLS/claim checks pass, live name-only login verified; visual/accessibility audit still needs a final pass.
