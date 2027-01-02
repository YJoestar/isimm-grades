# Technical Architecture — Supabase + Vercel

## 1. Locked technology decisions

- Next.js App Router + TypeScript.
- Vercel Hobby initially, subject to non-commercial-use eligibility and quota review.
- Supabase PostgreSQL for application data.
- Supabase Auth anonymous sessions for name-only access. This does not verify identity or provide account recovery.
- `@supabase/ssr` and `@supabase/supabase-js` for cookie-backed Next.js integration.
- Python worker for Google Drive discovery and PDF extraction.
- One configured Google Drive folder only.
- In-app notifications and opt-in browser push are **specified but not implemented** (`DECISIONS.md` D11).
- English/French and light/dark themes; account dashboard and admin import table are not yet account-scoped i18n dictionaries.

The SQLite/D1 file `database/0001_schema.sql` is a legacy starter and must not be applied to Supabase. Create versioned Postgres migrations based on `DATA_MODEL.md` and the new name-claim model.

## 2. Logical architecture

```text
Student browser
      |
      v
Next.js App (Vercel)
  |-- Supabase Auth (anonymous name-only session)
  |-- SSR cookies / server-validated user
  |-- archive search and document pages
  |-- public, rate-limited, bounded name-candidate search
  |-- user profile and one-active-selection RPCs
  |-- account-scoped record views and descriptive statistics
  |-- protected single-admin import routes (permanent admin only)
  |-- [not implemented] in-app notifications / push preference UI
      |
      v
Supabase PostgreSQL + RLS
  |-- documents / versions / metadata
  |-- grade_records (source-scoped)
  |-- student_name_candidates
  |-- student_name_candidate_records
  |-- profiles / profile_name_claims
  |-- notifications / preferences / subscriptions (no client UI)
  |-- issue_reports / admin_audit_log (no client UI)

Google Drive (one root folder)
      |
      v
Python sync + PDF worker (GitHub Actions/manual)
  |-- recursive metadata discovery
  |-- download permitted PDFs ephemerally
  |-- one standard deterministic parser
  |-- name normalization and candidate grouping
  |-- validation/review batch
      |
      v
Protected Supabase ingestion (server-only secret)
```

## 3. Regions

**Linked project (2 January 2027):** `etqhlnkvhyafyrlmroez` in `eu-west-1` (Ireland), not the earlier Paris (`eu-west-3`) / Vercel `cdg1` recommendation. All three migrations are applied remotely (`20261230000001_foundation.sql`, `20261230000002_import_tracking.sql`, `20261231195115_name_only_session_claims_grants.sql`). No `vercel.json` function region is committed; verify the actual deployed region.

The Supabase region is difficult to change in place, and region selection is not legal authorization for international processing. Vercel static assets/CDN may be served globally; private APIs must not be publicly cached. Do not claim that `eu-west-1` means every related service operation remains exclusively in that region or in the EU.

See `SUPABASE_VERCEL_SETUP.md`, `SECURITY_PRIVACY_TUNISIA.md` and `VERCEL_HOBBY_TERMS_CHECK.md`. Vercel Hobby terms clarification, Tunisian data-protection/international-transfer review and real-data authorization remain unresolved release gates while real candidate names are already served.

## 4. Request-time boundaries

### Browser

- Uses only Supabase publishable key.
- Never receives secret/service-role key, Drive API key, VAPID private key or ingestion secret.
- Searches names publicly (no session needed), then receives an authenticated cookie-backed anonymous session only after explicit candidate selection.
- Cannot directly list all name candidates or all grade records.
- No service worker is implemented; profile-linked grade records are never cached in a service worker or CDN.

### Next.js server

- Validates Supabase user through server Auth methods for authenticated routes.
- Enforces account ownership and rate limits (`src/lib/auth/rate-limit.ts`, in-memory per-process).
- Serves public, bounded name candidate results from `/api/names/search` via a server-only service-role client.
- Calls the `SECURITY DEFINER` RPCs (`select_name_candidate`, `clear_name_candidate_selection`, `get_my_selected_candidate`) after session validation; no direct client writes to `profile_name_claims`.
- Queries only source rows associated with the caller's one active selected candidate.
- Handles admin operations after verifying the permanent admin identity (`ADMIN_USER_ID` / server-managed `app_metadata`); anonymous sessions are denied.
- Sends private endpoints with `Cache-Control: private, no-store` and `X-Robots-Tag: noindex, nofollow` from `src/proxy.ts` (Next.js 16).

### Python ingestion worker

- Reads only the configured Google Drive root.
- Follows nested folders and Drive pagination.
- Handles resource keys where required and respects download capability.
- Downloads PDFs to an ephemeral workspace only when permitted.
- Runs the common parser profile `ISIMM_STANDARD_GRADE_SHEET_V1`.
- Skips CIN before persistent serialization.
- Extracts names and grades with page/row provenance.
- Creates normalized name candidate groups using exact deterministic matching and compatible context.
- Quarantines ambiguous data.
- Writes approved batches to Supabase through a server-only credential.
- Deletes temporary PDFs and raw debug output after processing.

Do not parse PDFs inside Vercel request handlers.

## 5. Supabase database security

- RLS enabled on every exposed table; migration `20261231195115_name_only_session_claims_grants.sql` revoked all `anon`/`authenticated` table grants from migration 1 and restored only minimal grants (reference labels and owner-scoped profile/claim/notification/preference/push/issue-report tables). Do not reapply migration 1 grants.
- No client `SELECT` grants on `grade_records`, `student_name_candidates`, `student_name_candidate_records` or document tables.
- Profile rows are scoped to `auth.uid()`; users may `SELECT` only their own claim rows, with direct writes denied.
- `self_claimed_unverified` cannot be changed by a client; one active claim per Auth user, selecting a new candidate revokes the previous.
- Candidate search is a bounded public server route; the secret key is server-only.
- Admin identity is a permanent Supabase Auth user pinned in `ADMIN_USER_ID` (or server-managed `app_metadata` role), never `user_metadata`; anonymous sessions are denied and there is no admin sign-in UI.
- Avoid convenience `SECURITY DEFINER` functions. The three reviewed exceptions — `select_name_candidate(uuid)`, `clear_name_candidate_selection()`, `get_my_selected_candidate()` — use `set search_path = ''`, fully qualified names, revoked `public`/`anon` execute and execute only for `authenticated`, deriving identity solely from `auth.uid()` with no `user_id` argument.
- Automated RLS tests must include two distinct users, a shared candidate claim and a non-owner attempt to access another account's profile/claims.

Remember: a self-claimed name is not an identity proof. Because anyone can claim any candidate, account-scoped query permissions do not make the underlying student identity confidential.

## 6. Data model boundaries

The detailed relational model is in `DATA_MODEL.md`. Key requirements:

- source-scoped grade records;
- separate document and version tables;
- raw grade notation retained;
- names retained/indexed only for the approved name-search purpose;
- no CIN;
- no matricule as account identity;
- profile/claim associations explicitly marked unverified;
- no student identity master record created by fuzzy matching;
- no academic calculation or aggregate tables (the dashboard computes descriptive statistics in `src/lib/analytics/profile-grades.ts` from numeric `grade_raw_text` of the selected candidate only; `>= 10` / `< 10` counts are an open owner decision / release blocker, `DECISIONS.md` D6).

## 7. Data flow and feature flags

```env
PUBLIC_ARCHIVE_ENABLED=true
NAME_CLAIM_ENABLED=false
PDF_ROW_EXTRACTION_ENABLED=false
BROWSER_PUSH_ENABLED=false
ADMIN_SYNC_ENABLED=false
```

`NAME_CLAIM_ENABLED`, `PDF_ROW_EXTRACTION_ENABLED` and `BROWSER_PUSH_ENABLED` are **inert** for live name search/claims (`/api/names/search` and `/api/names/claim` are decoupled from `NAME_CLAIM_ENABLED` so name-only entry works; push is not implemented). `PUBLIC_ARCHIVE_ENABLED` gates archive routes and `ADMIN_SYNC_ENABLED` gates admin import (bypassed in `NEXT_PUBLIC_VERCEL_ENV=development`). Do not treat these flags as protecting production from real student data: the linked project already contains real candidate names, and data-protection/international-transfer and Vercel Hobby terms remain unresolved release gates.

## 8. Search

- Public archive search is over document metadata only.
- Student-name search (`/api/names/search`) is public (no existing Supabase session): min 3, max 80 chars, max 15 results, 10 req/min per IP in-memory rate limit, server-only service-role query, no bulk export.
- Use normalized name search fields; preserve raw names for display.
- Name search returns allowlisted DTOs (`id`, `displayName`, `programmeFamilyId`, `programmeLabelEn`, `programmeLabelFr`, `levelLabel`, `cohortContext`, `groupContext`) only; never `normalized_full_name`, `source_row_count`, grade rows, CIN or matricule.
- Selected-candidate grade view is account-scoped but unverified by student identity.
- No name search or personal records in URLs, browser titles, analytics or logs.

## 9. Sync reliability

- Drive file ID is source-file identity.
- SHA-256 content hash identifies an exact version.
- Modified time is a change hint, not a substitute for hash when download is permitted.
- Re-run of the same file version is idempotent.
- File rename/path change updates metadata without duplicating the source document.
- File content change creates a new version; changed rows are reviewed.
- Partial Drive traversal must never be interpreted as file deletion.
- Track last successful sync separately from last attempted sync.

## 10. Free-tier and backup limits

See `SUPABASE_VERCEL_SETUP.md` and `FREE_HOSTING_DEPLOYMENT.md`. Supabase Free can pause after inactivity and does not include automatic backups. Vercel Hobby has quotas, personal/non-commercial restrictions, and current content/model-training and third-party-benefit clauses that require written clarification before real student data is sent through it. Keep encrypted database backup/restore procedures and do not promise always-on availability.

## 11. Environments

- `local`: synthetic fixtures by default.
- `preview`: synthetic data only; no production personal records.
- `production-synthetic`: connected Supabase/Vercel wiring with generated test rows.
- `production-records`: only after the authorization, regional transfer and privacy gate.

The linked project already serves real candidate names while those gates remain unresolved (`DECISIONS.md` D5). Never copy production grade rows or real PDF pages into local/preview or Git.
