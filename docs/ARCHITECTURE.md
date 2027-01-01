# Technical Architecture — Supabase + Vercel

## 1. Locked technology decisions

- Next.js App Router + TypeScript.
- Vercel Hobby initially, subject to non-commercial-use eligibility and quota review.
- Supabase PostgreSQL for application data.
- Supabase Auth anonymous sessions for name-only access. This does not verify identity or provide account recovery.
- `@supabase/ssr` and `@supabase/supabase-js` for cookie-backed Next.js integration.
- Python worker for Google Drive discovery and PDF extraction.
- One configured Google Drive folder only.
- In-app notifications and opt-in browser push.
- English/French and light/dark themes.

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
  |-- rate-limited, bounded name-candidate search
  |-- user profile and self-claim routes
  |-- account-scoped record views
  |-- in-app notifications / push preference UI
  |-- protected single-admin routes
      |
      v
Supabase PostgreSQL + RLS
  |-- documents / versions / metadata
  |-- grade_records (source-scoped)
  |-- student_name_candidates
  |-- student_name_candidate_records
  |-- profiles / profile_name_claims
  |-- notifications / preferences / subscriptions
  |-- issue_reports / admin_audit_log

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

Recommended initial latency configuration, subject to legal review:

- Supabase specific region: Paris (`eu-west-3`).
- Vercel Functions region: Paris (`cdg1`).

The Supabase region is difficult to change in place; choose only after deciding whether international processing is allowed. Vercel static assets/CDN may be served globally; private APIs must not be publicly cached. Do not claim that selecting Paris means every related service operation remains exclusively in France/EU.

See `SUPABASE_VERCEL_SETUP.md`, `SECURITY_PRIVACY_TUNISIA.md` and `VERCEL_HOBBY_TERMS_CHECK.md`. Vercel Hobby is only a synthetic-data target until written terms clarification resolves its current Model Training and third-party-benefit clauses for this application.

## 4. Request-time boundaries

### Browser

- Uses only Supabase publishable key.
- Never receives secret/service-role key, Drive API key, VAPID private key or ingestion secret.
- Uses authenticated cookie-backed session.
- Cannot directly list all name candidates or all grade records.
- Does not cache profile-linked grade records in the service worker or CDN.

### Next.js server

- Validates Supabase user through server Auth methods.
- Enforces account ownership and rate limits.
- Serves bounded name candidate results.
- Creates/revokes profile claims after session validation.
- Queries only source rows associated with the caller's selected candidate groups.
- Handles admin operations after verifying the single configured admin identity.
- Sends private endpoints with `Cache-Control: private, no-store`.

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

- RLS enabled on every exposed table.
- No broad client `SELECT` on `grade_records` or candidate source rows.
- Student profile and claim rows are scoped to `auth.uid()`.
- `self_claimed_unverified` cannot be changed by a client.
- Candidate search is a bounded server route; the secret key is server-only.
- Admin role is stored in server-managed `app_metadata` or a protected admin table, never in `user_metadata`.
- Do not write a public `SECURITY DEFINER` function unless its necessity and hardening are reviewed.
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
- no academic calculation or aggregate tables.

## 7. Data flow and feature flags

```env
PUBLIC_ARCHIVE_ENABLED=true
NAME_CLAIM_ENABLED=false
PDF_ROW_EXTRACTION_ENABLED=false
BROWSER_PUSH_ENABLED=false
ADMIN_SYNC_ENABLED=false
```

Keep name claims, real row ingestion and persisted push subscriptions off until the privacy/hosting/authorization gate passes. Build and test them with synthetic data first.

## 8. Search

- Public archive search is over document metadata only.
- Student-name search requires a signed-in Supabase Auth session.
- Use normalized name search fields; preserve raw names.
- Minimum query length, maximum result count, rate limit and no bulk export.
- Name search returns name + minimal academic context only; never grade rows, CIN or matricule.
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

Never copy production grade rows or real PDF pages into local/preview or Git.
