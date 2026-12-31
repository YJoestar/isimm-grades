# Data Model — Supabase PostgreSQL

This logical model is the source of truth for the Supabase schema. Implement it through versioned Postgres migrations. The old SQLite/D1 starter SQL is not a production schema for this chosen stack.

## 1. Design principles

- Every grade record is traceable to one source document version, page and row.
- Original raw grade notation and name spelling are preserved.
- Names are indexed because the owner chose name-based self-claim onboarding.
- CIN is never extracted or stored.
- Matricule is not an account identity key and is not exposed in the name-search flow.
- A name claim is always unverified.
- Different source contexts are not merged into a global student identity using fuzzy matching.
- Academic calculations, averages, aggregate statistics, rankings and grade formula tables are out of scope.

## 2. Entities

### `profiles`

One row per Supabase Auth user (`id = auth.users.id`). Store only app-specific preferences:

- locale (`en` or `fr`);
- theme (`light`, `dark`, `system`);
- created/updated timestamps;
- optional non-sensitive UI preferences.

Do not trust a client-supplied role or identity field. Admin role is server-managed.

### `program_families`

Stable programme-family records: `preparatory`, `licence`, `engineering`, `master`. UI labels are translated. Detailed labels remain configurable and source-grounded.

### `academic_levels`

Optional curated level labels (CPI1, CPI2, ING1 etc.) with programme-family reference and provenance/review status.

### `documents`

One row per Drive file ID:

- unique Drive file ID;
- source parent ID/path;
- original filename;
- MIME type;
- Drive modified time;
- Drive webViewLink;
- resource key reference only if needed and protected;
- current version ID;
- status (active, unsupported, inaccessible, removed, review_required).

### `document_versions`

One row per content version:

- document ID;
- SHA-256 content hash;
- byte size;
- download/processing timestamps;
- PDF page count;
- parser profile/version;
- extraction status;
- review status.

### `document_metadata`

Version-level extracted/curated metadata:

- programme family;
- PDF-declared programme/path label;
- level;
- PDF-declared semester;
- Drive folder semester/path;
- subject raw text and normalized alias;
- assessment raw label;
- teacher raw text;
- date raw text and parsed date only if reliable;
- per-field provenance (`pdf_text`, `folder_path`, `admin_curated`, `unknown`).

### `grade_records`

One source row:

- document version ID;
- page number;
- source row number;
- raw first name;
- raw family name;
- raw full name for display;
- normalized name search field;
- name parse/review status;
- raw grade text;
- grade value kind (`numeric`, `absence`, `blank`, `dash`, `not_applicable`, `unparsed`);
- optional decimal parse only when unambiguous;
- parser confidence and review status;
- source row fingerprint.

Do not include CIN. Do not make matricule the student/profile primary key. If the parser reads the matricule column for layout checks, discard it before persistent serialization unless a separately approved operational need is documented.

### `student_name_candidates`

A candidate group created from exact normalized name and compatible academic context:

- candidate ID;
- display name (source spelling selected deterministically, preserving variants separately where required);
- normalized full name;
- programme-family ID;
- academic-level/cohort context when known;
- teaching/exam group context only if required for disambiguation;
- candidate status (`available`, `ambiguous`, `review_required`, `retired`);
- provenance/count metadata without exposing marks.

Do not create a global unique key on normalized name alone. Same-name people and cross-cohort contexts must remain separable.

### `student_name_candidate_records`

Join table linking candidate groups to source grade rows. Only exact normalized matching with compatible context may be automated. Ambiguous links must be held for admin review. A user search suggestion must not itself create or merge these data links.

### `profile_name_claims`

Associates one Supabase Auth account with one candidate group:

- user ID (`auth.users.id`);
- candidate ID;
- status fixed to `self_claimed_unverified`;
- created timestamp;
- revoked timestamp, if revoked.

A user may claim more than one candidate group. Multiple accounts may claim the same candidate; do not implement first-claim-wins. Client may create/revoke only claims belonging to `auth.uid()`; client cannot set status to verified.

### `sync_runs`

Start/end, trigger, status and counts. No student names, identifiers or marks.

### `document_events`

Added/updated/removed/inaccessible/reindexed events containing only document metadata, no student-level marks or names.

### `notifications`

In-app notification rows tied to a Supabase Auth user, category, generic message key, document event reference, read timestamp and created timestamp. Never place an individual mark/name/matricule in a push message.

### `notification_preferences`

Per-account programme/level/subject follows and notification settings.

### `push_subscriptions`

Per-user browser endpoint, p256dh/auth keys, created/expiry timestamps and status. Protect as sensitive technical data; allow user to unsubscribe and purge expired endpoints.

### `issue_reports`

Issue category, document reference, optional page, description, user ID if signed in, status and admin response. Do not request CIN/matricule.

### `admin_audit_log`

Admin action type, target entity, timestamp, request correlation ID and reason. Exclude raw marks, CIN, passwords, auth tokens and full row payloads.

### `import_batches`

Local ingestion run tracking (server-only, service-role writes):

- batch ID, trigger type (`manual`, scheduled, retry), import mode (`dry_run`, `names_only`, `full`), environment;
- status (`running`, `completed`, `partial`, `failed`), start/end timestamps;
- counts: files discovered/processed/failed/skipped, names extracted/imported, duplicates detected, grade records imported;
- error code and a safe summary containing no student marks, CIN, matricule or full row payloads;
- optional link to the source archive root/provider used for the run.

### `import_file_records`

Per-file result for an import batch (server-only, service-role writes):

- batch ID, source path/filename, SHA-256 content hash, byte size, PDF page count;
- file status (`discovered`, `processed`, `failed`, `skipped`, `review_required`) and extraction status;
- counts: names extracted, grade rows extracted, warnings, errors;
- error/warning details; pipeline stage reached.

These tables record operational history only. They are not a source of grade content and must not expose names, marks or CIN beyond what the source row itself already does.

## 3. Name normalization and candidate grouping

- Preserve `first_name_raw`, `family_name_raw`, `full_name_raw`.
- Build a separate normalized search representation using a deterministic Unicode/case/spacing/accent policy.
- Search may accept partial tokens; record-to-candidate linking must use exact normalized full name and compatible context.
- Do not fuzzy-join first name/family name permutations.
- Do not merge across programmes/levels/cohorts based only on name.
- If context is insufficient to differentiate duplicate names, mark the candidate ambiguous.
- Keep admin-reviewed aliases as explicit alias mappings with audit trail if introduced later.

See `NAME_BASED_ACCOUNT_LINKING.md` and `CONSISTENT_PDF_TEMPLATE.md`.

## 4. Identity semantics

- Supabase Auth user ID authenticates the account, not the student named in a PDF.
- `profile_name_claims` means “this account selected this candidate”, not “this user is verified as this student”.
- Do not expose the candidate as verified.
- Do not block other accounts from selecting the same candidate.
- A record's stable identity is source version + page + row.

## 5. Raw-value semantics

- `numeric`: clearly parseable numeric source cell; preserve raw notation.
- `absence`: exact absence token such as `ABS`.
- `blank`: empty source cell.
- `dash`: source dash/placeholder.
- `not_applicable`: explicit source notation whose meaning is clear.
- `unparsed`: non-empty but uncertain.

A numeric zero is not blank/absence. No raw grade field participates in calculations.

## 6. Supabase/RLS requirements

- Enable RLS on every exposed table.
- Revoke broad grants before granting table-specific operations.
- `profiles`: only owner reads/updates own record.
- `profile_name_claims`: only owner reads/creates/revokes own claims; `claim_status` server-controlled.
- `student_name_candidates`: no broad direct public/authenticated `SELECT`; search through a bounded server endpoint.
- `grade_records`: no direct unrestricted `SELECT`; enforce relationship to user's selected candidate group(s).
- Ingestion/admin: server-only secret/service-role key, never browser.
- Admin designation stored in trusted server-managed `app_metadata` or protected table; never `user_metadata`.
- Add RLS integration tests for two accounts, including both accounts selecting the same candidate.

Supabase RLS documentation: https://supabase.com/docs/guides/database/postgres/row-level-security

## 7. Indexes and constraints

- Unique document Drive file ID.
- Unique `(document_id, content_sha256)` for versions.
- Unique `(document_version_id, page_number, source_row_number)` for source rows.
- Index normalized name search, but expose it only through the bounded authenticated endpoint.
- Index document metadata search/filter columns.
- Foreign keys on all relations.
- Check constraints for statuses and grade value kinds.
- Do not create average/credit/ranking/materialized academic aggregate tables.

## 8. Retention

Delete temporary PDF downloads and extraction scratch files after import. Keep source hashes/version metadata and audit history only for an approved retention period. Support account deletion, claim revocation, source takedown and deletion/correction requests according to the confirmed legal process.

## 9. Local ingestion pipeline (simulation)

The reference ingestion pipeline is a Python implementation under `src/ingestion/` invoked by the server-only API routes (`/api/import/run`, `/api/import/history`, `/api/import/retry`). It is source-agnostic through a `DocumentSource` abstraction; the current implementation uses `LocalArchiveProvider` over a local ZIP-extracted folder (`LOCAL_ARCHIVE_ROOT`).

Stages (13): discovery → file hashing → duplicate detection → text extraction → document classification → metadata extraction → name extraction → grade-row extraction → normalization → validation → staging/deduplication → persistence → reporting.

The pipeline is read-only against the source archive. It never mutates source PDFs and never computes academic aggregates. Dry run (`dry_run`) performs extraction and classification without database writes; `names_only` imports candidate metadata without grade publication; `full` is restricted to local development (`ADMIN_SYNC_ENABLED`). Re-running the same content is idempotent via content hashes and unique constraints.

See `LOCAL_INGESTION_SIMULATION.md`, `DATASET_IMPORT_AUDIT.md`, `NAME_EXTRACTION.md` and `IMPORT_VALIDATION.md` for the observed dataset, extraction results and validation behaviour.
