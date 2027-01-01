# M-ARK — ISIMM Results | Implementation Pack

**Purpose:** product, brand, design and engineering specification for an independent ISIMM student grade-discovery platform.  
**Status:** implementation pack; not a deployed application.

## Working brand direction

- Leading provisional name: **M-ARK**; descriptor: **ISIMM Results**. This is not trademark-cleared and does not imply official institute endorsement.
- Proposed palette: architectural blue, cool paper/limestone, deep ink and a restrained warm amber. These are product tokens inspired by public campus photography, not official ISIMM brand colours.
- Read `docs/BRAND_RESEARCH.md`, `docs/NAME_SHORTLIST.md`, `docs/VISUAL_IDENTITY.md` and `docs/PHOTO_REFERENCE_BOARD.md` before making visual or naming decisions.

## Locked decisions

- Stack: Next.js + TypeScript, Supabase PostgreSQL/Auth, Vercel.
- Single source: Google Drive folder `11cky-THcM5WZzZ633otzWXkag0-LZRqj` only.
- Programmes: Preparatory Cycle, Licence, Engineering Cycle and Master.
- PDF format: owner confirms a consistent logical grade-sheet format; use one primary parser profile with validation and exception review.
- Accounts: students create a Supabase Auth account, search their name from the grade PDFs and select a matching candidate.
- Identity: no institutional/student verification. Name association is a self-claim and always unverified; another account can select the same name.
- Administrator: one person only.
- Languages: English and French.
- Notifications: in-app plus opt-in browser push.
- Appearance: professional design with light and dark themes.
- Budget: zero recurring spend targeted; free-tier quotas, pausing, mail limits and Vercel Hobby terms apply. Vercel Hobby terms require a written compatibility review before real student data passes through Vercel; see `docs/VERCEL_HOBBY_TERMS_CHECK.md`.
- No academic calculations of any kind: no coefficients, averages, weighted marks, credits, validation, pass/fail, ranking, projections or statistics.

## Start here

1. Read `docs/OWNER_DECISIONS.md` to understand the owner-confirmed requirements.
2. Read `MASTER_PROMPT.md` in full.
3. Read `docs/BRAND_RESEARCH.md`, `docs/NAME_SHORTLIST.md`, `docs/VISUAL_IDENTITY.md` and `docs/PHOTO_REFERENCE_BOARD.md` before any brand or UI implementation.
4. Read `DESIGN.md` before any UI implementation.
5. Read `docs/NAME_BASED_ACCOUNT_LINKING.md` and understand that name selection is not student identity verification.
6. Read `docs/SUPABASE_VERCEL_SETUP.md` for the chosen stack, Auth, RLS, regions and free-tier limits.
7. Read `docs/CONSISTENT_PDF_TEMPLATE.md` before building the parser.
8. Read `docs/SECURITY_PRIVACY_TUNISIA.md` and `docs/VERCEL_HOBBY_TERMS_CHECK.md` before processing real student names/marks.
9. Follow `docs/IMPLEMENTATION_ROADMAP.md` and `docs/QA_ACCEPTANCE.md`.

## Folder map

- `MASTER_PROMPT.md` — main Claude Code/coding-agent task.
- `DESIGN.md` — binding art direction and anti-slop requirements.
- `docs/BRAND_RESEARCH.md` — institutional/social research, photo findings and naming collision scan.
- `docs/NAME_SHORTLIST.md` — provisional name and clearance checklist.
- `docs/VISUAL_IDENTITY.md` — wordmark concept, palette, typography and UI art direction.
- `docs/PHOTO_REFERENCE_BOARD.md` — campus photo references and reuse restrictions.
- `CLAUDE.md` — project-level Claude Code instructions.
- `docs/` — owner decisions, PRD, access, architecture, data model, name linking, PDF template, Supabase/Vercel, Vercel Hobby terms, ingestion, privacy, testing and roadmap.
- `database/0001_schema.sql` — legacy SQLite/D1 reference only; do not apply to Supabase.
- `fixtures/` — synthetic records only.
- `scripts/` — Drive discovery starter.
- `.github/workflows/` — metadata sync workflow starter.
- `.claude/skills/` — project build/design-review guidance.

## Critical boundaries

- This pack contains no real grade PDFs, actual student names, CIN values, matricules or real student marks.
- Never commit the source ZIP, extracted PDFs, production rows, personal screenshots or database backups to Git.
- Never extract/store CIN.
- Name-only access creates an anonymous Supabase session; it does not prove control of a persistent account or that the user is the named student.
- Anyone who knows a name can start a session using it. Name claims and linked records remain self-claimed and unverified.
- Name claims are not private identity verification. Do not claim otherwise in product copy.
- Do not calculate grades or invent academic rules.
- Real grade/name processing must pass authorization, Tunisian data-protection and international-transfer review first.

## Research baseline

Stack/API/free-tier research checked on **30 December 2026**. Provider terms, APIs, region lists and quotas change. Re-check official sources before deployment. See `docs/RESEARCH_SOURCES.md` and the new stack decision document.
