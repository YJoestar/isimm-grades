# Dataset Import Audit — DATA_TRANSMISSION_SOURCES_ET_PDFS.zip

Date: 2026-12-31 (status updated 2 January 2027)
Status: Audited — archive contains course manuals, not grade sheets.

**Live status (see `../DECISIONS.md` D4, D5, D9 and `RELEASE_CHECKLIST.md`):** This audit covers the local ZIP fixture only. The linked Supabase project `etqhlnkvhyafyrlmroez` already contains real candidate names and serves public `/api/names/search` + name-only claim; legal/privacy/Vercel Hobby real-data gates remain unresolved.

## 1. Source archive

- Archive: `DATA_TRANSMISSION_SOURCES_ET_PDFS.zip` (local download, not the configured Google Drive root).
- Extracted to a temporary local folder (`LOCAL_ARCHIVE_ROOT`).
- Contents: 3 PDF files, all belonging to a single Data Transmission (CPI2) course at ISIMM.

| File | Pages | Description |
|---|---|---|
| `DATA_TRANSMISSION_MANUEL_COMPLET_FR.pdf` | 46 | Complete French course manual |
| `DATA_TRANSMISSION_SUJETS_BLANC_FR.pdf` | 22 | French exam-prep / white-paper topics book |
| `DATA_TRANSMISSION_PACK_COMPLET_FR.pdf` | 68 | French combined manual + topics pack |

## 2. Finding: no grade sheets

The archive contains **course manuals and exam-prep material**, not student grade sheets. There are:

- no student names, matricules or CIN columns;
- no per-student grade values;
- no tabular grade-sheet layout with headers such as `NOM`, `PRENOM`, `NOTE`.

The pipeline therefore classifies every file as `review_required` (not a grade sheet) and imports no grade records. This is the correct, safe outcome: the pipeline never fabricates student data from narrative text.

## 3. Name extraction and false positives

Name extraction runs on extracted text and produces candidate groups. Because these are course manuals, the extraction returns **366 "name" hits that are false positives** — technical terms, capitalized section headings and acronyms mistaken for person names (e.g. "Carrier Sense", "Address Resolution", "Detector"). None corresponds to a student.

Consequences:

- No real student names are available from this archive.
- The 366 hits must not be published as grade-sheet candidates.
- The pipeline quarantines them via document classification (non-grade-sheet → review_required) rather than importing them as usable candidates.

## 4. Correct source for real grade sheets

To exercise name search, grade records and account linking end-to-end, the source must be the real ISIMM grade-sheet PDFs from the configured Google Drive root (the production source of truth). The local ZIP is a simulation fixture only.

When only this local archive fixture is loaded:

- `/api/import/run` with mode `full` or `names_only` processes the archive and reports `files_discovered = 3`, `names_extracted > 0` (366 false positives), `grade_records_imported = 0`, and a `partial`/`review_required` outcome.
- Name search backed by this fixture alone would return no usable student candidates. The linked Supabase project, however, already serves real candidate names from its seeded `student_name_candidates` table.

## 5. What this audit proves

- The pipeline correctly detects the absence of grade-sheet structure instead of hallucinating rows.
- Classification and validation fail safe (quarantine, not publish).
- Idempotent re-runs produce no duplicates (content-hash based).
- The architecture is ready for real grade sheets once a compliant source is supplied.

## 6. Next steps to enable real ingestion

1. Point `LOCAL_ARCHIVE_ROOT` (or the Drive source) at the grade-sheet PDFs.
2. Confirm source-permission, Tunisian data-protection/international-transfer and Vercel Hobby terms gates (`SECURITY_PRIVACY_TUNISIA.md`, `VERCEL_HOBBY_TERMS_CHECK.md`, `RELEASE_CHECKLIST.md`).
3. Note that `NAME_CLAIM_ENABLED` is **inert** for live name search/claim (D5); `ADMIN_SYNC_ENABLED` gates admin import only. Do not treat flags as the real-data gate.
4. Run `/api/import/run` with `dry_run` first, review counts, then `names_only`, then `full` in local development.
5. `student_name_candidates` in the linked project is already populated with real candidate names (D9); real-data release still requires the unresolved gates in step 2.
