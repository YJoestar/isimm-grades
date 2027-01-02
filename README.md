# M-ARK — ISIMM Results

Independent, source-traceable grade-document discovery for the single supplied public ISIMM Google Drive folder (`11cky-THcM5WZzZ633otzWXkag0-LZRqj`). This is a student project, **not** an official ISIMM or University of Monastir service.

**Status (2 January 2027):** working Next.js application with synthetic archive fixtures plus a **linked Supabase project that already contains real candidate names**. Real-data launch is **blocked** pending authorization, Tunisian data-protection/international-transfer review, Vercel Hobby terms clarification, and an owner decision on descriptive statistics. Do not describe this as production-ready.

> **Canonical sources:** `DECISIONS.md` (D1–D12, current technical and product decisions), `docs/OWNER_DECISIONS.md` (owner-confirmed requirements, with reconciliation note), and `RELEASE_CHECKLIST.md` (release gates). Where an older document disagrees with `DECISIONS.md`, `DECISIONS.md` describes the shipped implementation.

## What works today

- **Archive discovery (`/`, `/results`, `/archive`, `/documents/...`)**: EN/FR dictionaries, light/dark themes, URL-synced filters, sorting, pagination, responsive cards/table, exact source notation (`ABS`, blank and dash are never converted to zero), source PDF/page/row provenance, and exact source-derived home counts when the Supabase summary is ready. Shipped fixtures are synthetic.
- **Name-only anonymous sign-in (`/sign-in`)**: type at least 3 characters, explicitly choose one candidate from the bounded suggestions, then start (or reuse) an anonymous Supabase Auth session and store a single `self_claimed_unverified` claim via the `select_name_candidate` RPC. There is **no email/password student flow**; `/sign-up` redirects to `/sign-in`.
- **Linked-name account (`/account`)**: shows the selected candidate, one active claim, and source records associated with that candidate, plus descriptive statistics (see the open owner decision below).
- **Admin import API (`/admin/import`, `/api/import/*`)**: requires a permanent Supabase Auth user pinned in `ADMIN_USER_ID` and denied to anonymous sessions; there is no dedicated admin sign-in UI yet.

### Important limitations and risks

- **Name-only access is impersonable.** Anyone who knows a listed name can start a session and select the same candidate; a name is not a credential, identity proof, or verified profile. A session lives in that browser's Supabase auth cookies and cannot be recovered by name on another browser or after sign-out.
- **One active claim per Auth user** (`self_claimed_unverified`); selecting a new candidate revokes the previous one. Multiple distinct Auth users may claim the same candidate (no first-claim-wins).
- **Descriptive statistics conflict (D6, release blocker):** the dashboard currently computes average, median, highest, lowest, and `>= 10` / `< 10` counts from numeric `grade_raw_text` of the selected candidate. This conflicts with the "no pass/fail" exclusion in `docs/OWNER_DECISIONS.md`. No coefficients, weighted averages, credits, rankings, percentiles, predictions, or official academic decisions are computed. Owner confirmation is required.
- **Flags are not a real-data gate (D5):** `NAME_CLAIM_ENABLED` and `PDF_ROW_EXTRACTION_ENABLED` are inert for the live name search/claim routes; the linked Supabase project already serves real candidate names. `PUBLIC_ARCHIVE_ENABLED` gates archive routes and `ADMIN_SYNC_ENABLED` gates admin import.
- **Not implemented (D11):** service worker / web manifest / installable PWA / Web Push / in-app notification feed, Results Radar, "Report an issue", admin review queue / Drive sync UI / dry-run preview UI, and account-scoped i18n dictionaries for `ProfileGradesDashboard.tsx` and `AdminImportClient.tsx`.

## Local setup

Requirements: Node.js 20+, npm, and (for database verification) the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started).

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and fill in the Supabase values:

   | Variable | Purpose |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (safe for browser) |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key (safe for browser) |
   | `SUPABASE_SECRET_KEY` | Server-only secret/service-role key for bounded name search and admin operations |
   | `ADMIN_USER_ID` | Immutable UUID of the single permanent admin Auth user |
   | `NAME_SEARCH_MIN_CHARS` / `NAME_SEARCH_MAX_RESULTS` / `NAME_SEARCH_RATE_LIMIT_PER_MINUTE` | Search tuning (defaults `3`, `15`, `10`) |

   Never prefix secret keys with `NEXT_PUBLIC_`, and never commit `.env.local`, production rows, PDFs, or database backups to Git.

3. Apply migrations to the target Supabase project (three migrations; see `DECISIONS.md` D9):

   ```bash
   npx supabase link --project-ref <project-ref>
   npx supabase migration list
   npx supabase db push
   ```

   Migration order matters: `20261230000001_foundation.sql`, `20261230000002_import_tracking.sql` (revokes broad `anon`/`authenticated` grants), `20261231195115_name_only_session_claims_grants.sql` (restores minimal read grants and creates the hardened `select_name_candidate`, `clear_name_candidate_selection`, `get_my_selected_candidate` RPCs). Do not reapply migration 1 grants.

4. Enable **Anonymous Sign-Ins** in Supabase Auth (Dashboard → Authentication → Providers → Anonymous Sign-Ins). Name-only login fails with a clear error if it is disabled.

5. Start the dev server:

   ```bash
   npm run dev
   ```

   Open `http://127.0.0.1:3000` (or `http://localhost:3000`). `next.config.ts` sets `allowedDevOrigins: ['127.0.0.1']` for Next.js 16 client bundles.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Next.js development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm test` | Vitest unit + mock-server integration suite (61 tests, 11 files) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npx playwright test` | Playwright e2e suite (13 tests: auth, desktop/mobile results, theme/i18n) |
| `RUN_RLS_INTEGRATION_TESTS=true RLS_TEST_ALLOW_REMOTE=true npm run test:rls` | Opt-in live RLS/claim check against the configured Supabase project (creates and cleans up anonymous test users) |

The Playwright config starts `tests/e2e/start-test-server.mjs` on `127.0.0.1:3000` with a mock Supabase Auth/PostgREST server; it needs no live database or secrets.

## Architecture and security

- Next.js 16 App Router + TypeScript, `@supabase/ssr` cookie-backed sessions, `src/proxy.ts` for session refresh / `no-store` headers, Vercel target.
- `/api/names/search` is a **public** server-only endpoint (no session exists before sign-in) using the service-role key on the server. It accepts 3–80 characters, returns at most 15 allowlisted DTOs (`id`, `displayName`, programme/level/cohort/group context), and applies a 10 req/min per-IP in-memory rate limit (best-effort per instance when horizontally scaled). It never returns `normalized_full_name`, `source_row_count`, marks, CIN, or matricule.
- Direct client writes to `profile_name_claims` are denied; `anon` and `authenticated` have no grants on `student_name_candidates`, `student_name_candidate_records`, `grade_records`, or document tables. Identity for the claim RPCs comes solely from `auth.uid()`.
- Candidate IDs are any 8-4-4-4-12 hexadecimal PostgreSQL `uuid`; hash-derived IDs are valid (D2).
- Preserve raw grade notation; never store CIN; never use matricule as an account identity key; keep personal routes `private, no-store`.

## Deployment, costs and limits

- Target hosting is Vercel Hobby + Supabase Free, with PDF parsing in a separate Python worker / GitHub Actions job rather than Vercel request handlers. A Paris (`cdg1` / `eu-west-3`) example appears in the setup docs; the **currently linked project** `etqhlnkvhyafyrlmroez` is in `eu-west-1`.
- Zero recurring spend is a target, not a guarantee. Supabase Free has database size/egress/storage/MAU quotas, pauses after inactivity, and no automatic backups; Vercel Hobby has monthly quotas and personal/non-commercial terms; GitHub Actions has free-minute limits.
- **Before processing real student data**, complete the source-permission scope, Tunisian data-protection/international-transfer review (`docs/SECURITY_PRIVACY_TUNISIA.md`), written Vercel Hobby terms clarification (`docs/VERCEL_HOBBY_TERMS_CHECK.md`), and M-ARK trademark clearance (`docs/NAME_SHORTLIST.md`). See `RELEASE_CHECKLIST.md`.

## Documentation map

- `DECISIONS.md` — canonical technical and product decisions (start here for current behavior).
- `RELEASE_CHECKLIST.md` — blockers and verification status.
- `MASTER_PROMPT.md`, `DESIGN.md`, `PRODUCT.md`, `CLAUDE.md` — build brief, visual contract, product schema and agent instructions.
- `docs/OWNER_DECISIONS.md` — owner-confirmed requirements (historical text annotated with reconciliation note).
- `docs/ACCESS_MODEL.md`, `docs/NAME_BASED_ACCOUNT_LINKING.md`, `docs/ARCHITECTURE.md`, `docs/DATA_MODEL.md`, `docs/PRODUCT_SPEC.md`, `docs/SUPABASE_VERCEL_SETUP.md` — architecture and data/access specs.
- `docs/SECURITY_PRIVACY_TUNISIA.md`, `docs/VERCEL_HOBBY_TERMS_CHECK.md`, `docs/FREE_HOSTING_DEPLOYMENT.md` — privacy, legal and hosting gates.
- `docs/QA_ACCEPTANCE.md`, `docs/IMPLEMENTATION_ROADMAP.md`, `docs/ADMIN_OPERATIONS.md`, `docs/I18N_ACCESSIBILITY.md`, `docs/NOTIFICATIONS_PWA.md` — QA, roadmap and specified-but-unimplemented features.
- `database/0001_schema.sql` — legacy SQLite/D1 reference only; do not apply to Supabase.
- `fixtures/` — synthetic records only. Never commit real PDFs, names, marks, CIN, or backups.

Research baseline checked on 30 December 2026; see `docs/RESEARCH_SOURCES.md`. Re-check provider terms, APIs, regions and quotas before deployment.
