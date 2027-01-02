# Import Validation Rules

Date: 2026-12-31 (status updated 2 January 2027)
Status: Rules defined and exercised against the course-manual archive (all quarantined).

See `../DECISIONS.md` (D5, D8, D9) and `RELEASE_CHECKLIST.md`: the linked Supabase project already holds real candidate names; legal/privacy/Vercel Hobby real-data gates remain unresolved and the feature flags are not an effective runtime safety gate for live name search/claim.

## 1. Pipeline validation stages

The pipeline validates at multiple points before anything is persisted:

1. **Discovery** — files found under the source root; unreadable/unsupported files recorded as failed/skipped.
2. **Hashing** — SHA-256 per file for change detection and dedupe.
3. **Duplicate detection** — content hashes and existing versions; re-processing same content is idempotent.
4. **Extraction** — text extraction status per file (success/held/failed).
5. **Classification** — grade-sheet vs non-grade-sheet via header/column detection.
6. **Metadata extraction** — provenance recorded (PDF text / folder path / admin curated / unknown).
7. **Name extraction** — candidate grouping; ambiguous duplicates flagged, not merged.
8. **Grade-row extraction** — raw notation preserved; value kinds distinct (`numeric`, `absence`, `blank`, `dash`, `not_applicable`, `unparsed`).
9. **Normalization** — deterministic name normalization.
10. **Validation** — rules below.
11. **Staging/deduplication** — staging then unique constraints.
12. **Persistence** — server-only writes (service role), with safe summaries.
13. **Reporting** — counts and safe summary; no marks/names/CIN in logs.

## 2. Validation rules applied

A file/row is accepted only if:

- **Headers/columns** expected for the parser profile are present and recognizable; deviations are quarantined (`review_required`).
- **Name/grade column overlap** does not occur (a column cannot be both a name and a grade column).
- **Page/row stability**: source pointers are stable per content version (page + row).
- **Grade kind distinctness**: numeric zero is not blank/absence/dash; raw notation preserved.
- **No CIN** extracted/persisted/logged/indexed.
- **Matricule** is not used as an account identity key and is not exposed in name search.
- **No fuzzy identity merging**; same name in unrelated contexts stays separate or ambiguous.
- **No academic aggregates** are computed or stored by the ingestion pipeline (dashboard descriptive statistics from selected-candidate numeric marks are separate and tracked as an open owner decision in D6).

If any rule fails, the file/row is quarantined (`review_required`/`failed`) and not published. The pipeline fails safe: missing evidence prevents import rather than guessing.

## 3. Observed result on the current archive

All 3 PDFs are classified as non-grade-sheets (no grade-sheet headers/columns). Validation therefore quarantines them:

- `files_discovered = 3`
- `files_processed = 3`
- `files_failed = 0` (extraction succeeded; classification is review_required)
- `grade_records_imported = 0`
- Outcome: `partial` / `review_required`, no grade publication

This is the correct safe outcome for a course-manual archive.

## 4. Idempotency

Re-running the same content does not create duplicates because persistence is backed by content hashes and unique keys. A changed source file creates a new version/review path, not an overwrite.

## 5. Enforcement points

- API routes enforce admin-only access for import operations (`/api/import/run`, `/api/import/history`, `/api/import/retry`); admin identity requires a permanent Supabase Auth user pinned in `ADMIN_USER_ID` (anonymous sessions denied; D8).
- `ADMIN_SYNC_ENABLED` gates admin import (bypassed only in `NEXT_PUBLIC_VERCEL_ENV=development`). `NAME_CLAIM_ENABLED` / `PDF_ROW_EXTRACTION_ENABLED` are inert for live name search/claim (D5) and must not be treated as real-data release gates.
- Service/secret key is server-only and never exposed to the browser.
- Responses use `Cache-Control: private, no-store`.
