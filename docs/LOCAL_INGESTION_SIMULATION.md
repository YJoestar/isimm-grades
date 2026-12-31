# Local Ingestion Simulation

Date: 2026-12-31
Status: Working simulation — verified via dry run against the local ZIP-extracted archive.

## 1. Purpose

Simulate the production ingestion flow without Google Drive credentials or a live source. The pipeline reads a local folder of PDFs through a source abstraction and reports what it would import. This validates discovery, hashing, classification, extraction, validation and reporting safely before any real source is connected.

## 2. How the simulation works

- `LocalArchiveProvider` (in `src/ingestion/provider.py`) scans a directory recursively for PDFs and computes SHA-256 per file.
- The 13-stage pipeline runs: discovery → hashing → duplicate detection → text extraction → document classification → metadata extraction → name extraction → grade-row extraction → normalization → validation → staging/deduplication → persistence → reporting.
- `DocumentSource` is the abstraction; `LocalArchiveProvider` is the current implementation. A future `DriveSource` can implement the same interface without changing the pipeline.
- The pipeline never mutates source PDFs and never computes academic aggregates.

## 3. Running it

CLI (from the app root):

```
python src/ingestion/cli.py
```

Environment:

- `LOCAL_ARCHIVE_ROOT` — folder containing the PDFs (required).
- `IMPORT_MODE` — `dry_run` (default), `names_only`, or `full`.
- `INGESTION_ENVIRONMENT` — `local` for simulation.

Output is JSON on stdout (discovery, per-file classification, extraction counts, safe summary). The Next.js API route `/api/import/run` invokes the same CLI with the chosen mode.

Modes:

- `dry_run` — extract and classify, no database writes.
- `names_only` — import candidate metadata only (no grade publication).
- `full` — import names, metadata and parsed grade records (local development only, requires `ADMIN_SYNC_ENABLED`).

## 4. Observed result (current archive)

Against the Data Transmission ZIP (course manuals):

- Files discovered: 3
- Classification: all `review_required` (no grade-sheet headers detected)
- Names extracted: 366 (all false positives — technical terms/headings)
- Grade rows extracted: 0
- Outcome: safe quarantine, no grade records published

This confirms fail-safe behaviour: the pipeline does not fabricate student data from narrative text.

## 5. Idempotency and dedupe

- Content hashes are stable per file; re-running the same content produces no duplicate records (unique constraints on hashes/version keys).
- Name staging deduplicates by normalized full name plus compatible academic context; ambiguous or overlapping cases are held for review, not merged.

## 6. Safety gates

All personal-data features default OFF (`NAME_CLAIM_ENABLED=false`, `PDF_ROW_EXTRACTION_ENABLED=false`, `ADMIN_SYNC_ENABLED=false`). The simulation runs safely with defaults and does not require enabling any flag for dry-run/classification.

## 7. Limitations of the simulation

- It uses a local folder, not the configured Drive root.
- The current archive has no real grade sheets, so it cannot demonstrate end-to-end grade publication or real name search.
- Real ingestion requires the production grade-sheet source and the privacy/source-permission/hosting gates passing.
