---
name: isimm-grades-build
description: Build and modify ISIMM Grades according to its Supabase/Vercel architecture, name-claim model, PDF source fidelity, privacy and design requirements.
---

# M-ARK / ISIMM Results Build Skill

Before making changes, read `MASTER_PROMPT.md`, `DESIGN.md`, `docs/BRAND_RESEARCH.md`, `docs/NAME_SHORTLIST.md`, `docs/VISUAL_IDENTITY.md`, `docs/PHOTO_REFERENCE_BOARD.md`, and the relevant docs in `docs/`, especially `OWNER_DECISIONS.md`, `NAME_BASED_ACCOUNT_LINKING.md`, `SUPABASE_VERCEL_SETUP.md`, `VERCEL_HOBBY_TERMS_CHECK.md`, `CONSISTENT_PDF_TEMPLATE.md`, `ACCESS_MODEL.md` and `SECURITY_PRIVACY_TUNISIA.md`.

## Always enforce

- Only the configured Google Drive folder is a data source.
- Support Preparatory Cycle, Licence, Engineering Cycle and Master.
- English/French, light/dark and responsive layouts are first-class.
- Stack: Next.js App Router + TypeScript, Supabase PostgreSQL/Auth, Vercel. Vercel Hobby must not process real student data until its current terms are clarified in writing.
- Students create Supabase Auth accounts, search names extracted from grade PDFs and self-select a candidate group.
- No institutional/student identity verification. Name selection is self-claim only; it cannot prove the user is that student. Every claim remains `self_claimed_unverified`; any account may select the same candidate. Never claim the account proves the user is that student.
- Use one primary parser profile `ISIMM_STANDARD_GRADE_SHEET_V1` for the owner-confirmed consistent logical PDF format; validate headers/rows and quarantine deviations.
- No grade calculations, averages, aggregates, rankings, statistics, predictions or what-if tools.
- Every displayed record points to a source document version, page and row.
- `ABS`, blank, dash and numeric zero remain distinct.
- Never extract/store CIN. Do not use matricule as account identity.
- Never fuzzy-merge people or combine same names across unrelated programme/level/cohort contexts.
- Supabase RLS on every exposed table. No unrestricted client access to candidate or grade tables.
- Validate Supabase sessions server-side. Never expose secret/service-role or Drive keys to the browser.
- Admin role comes from server-managed `app_metadata` or an immutable user UUID, never `user_metadata`.
- No raw PDFs or real student data in Git/fixtures/screenshots.
- Do not cache personal records; no names/marks/identifiers in URLs/logs/analytics/push payloads.
- Respect `DESIGN.md` and `docs/VISUAL_IDENTITY.md`; M-ARK is provisional; no generic SaaS template; never copy official institute/university logos or use photos without permission.

## Work method

1. State the intended change and which requirements it touches.
2. Inspect current code and related tests.
3. Implement the smallest coherent slice.
4. Add/adjust unit, RLS and integration tests.
5. Run lint, type-check, tests and build.
6. Report actual results, limitations and gates still disabled.

## Stop conditions

Stop before processing real personal records if the Tunisian privacy/transfer gate or Vercel Hobby terms gate has not been documented as passed. Stop before enabling name claims or persistent push storage if legal/data-region requirements remain unresolved. Never represent self-claimed names as verified identities. Never invent official grading rules.
