# Uploaded Drive Export — Dataset Audit

**Source examined:** `Notes-20261230T163751Z-1-001.zip`  
**Audit date:** 30 December 2026  
**Purpose:** guide importer design; not a public dataset or an assertion that the live Drive folder is unchanged.

## 1. Archive inventory

The uploaded ZIP contained:

- 155 archive entries in total;
- 119 PDF files;
- 36 directory entries;
- approximately 28.31 MiB total PDF content.

PDF count by directory/programme family:

| Folder family | PDF count |
|---|---:|
| Licence | 73 |
| Master | 27 |
| Engineering Cycle | 12 |
| Preparatory Cycle | 7 |
| **Total** | **119** |

All PDFs were located beneath the `Notes/Semestre1/` path in this export. The ZIP also contained semester-2 directory paths without PDF entries. Do not interpret this as proof that semester 2 has no published results in the live Drive folder; it describes only this export.

## 2. Important path-vs-document distinction

The folder name `Semestre1` is source folder metadata. PDFs can contain an internal semester label such as `SEM3` or another semester designation. Preserve both values:

- `drive_folder_path_semester`;
- `pdf_declared_semester`.

Do not overwrite one with the other or use the path as the sole source of truth.

## 3. Fields observed in sampled CPI PDFs

Representative PDFs examined included Algèbre 1, Optique, Techniques de communication 2 and algèbre 3. Their three-page sample layouts exposed text fields such as:

- parcours/programme;
- niveau;
- matière;
- assessment label (e.g. DS);
- date;
- enseignant;
- matricule;
- CIN;
- nom;
- prénom;
- note;
- Grp.Ens;
- Grp.Exam.

Not every field is guaranteed in every file. The CIN column must not be stored or indexed.

## 4. Extraction observations

- The sampled PDFs have a text layer, but plain-text extraction fragments the visual table alignment. Use coordinate-aware extraction.
- Sample PDFs had multiple pages; repeated headers and row/page continuity must be handled explicitly.
- Some date fields appear as hash placeholders such as `###########`; set parsed date to unknown rather than inventing a date.
- The same apparent name can occur with different matricule values across source sheets. Do not use matricule as the account identity key. Candidate grouping must preserve programme/level/cohort context and quarantine ambiguity; never merge by fuzzy name similarity.
- `ABS` is a distinct source state and must not become numerical zero.
- A numeric zero is a genuine mark if present; don't conflate it with blank or absence.

## 5. What this audit does not prove

- It does not prove the live Drive folder still has the same 119 files.
- The owner subsequently confirmed a consistent logical grade-sheet format. This audit itself sampled only representative files and does not independently prove every live PDF has the same geometry or text layer.
- It does not establish official academic rules, coefficients, grading formulas or programme taxonomy.
- It does not establish that any PDF's publication date equals its Drive modified time.
- It does not verify identity associations across different academic years.
- It does not authorize public re-publication of personal student records.

## 6. Importer rules derived from this audit

1. Build one primary standard-template parser profile after validating representative documents across programmes; quarantine deviations.
2. Preserve Drive path and PDF-declared semester separately.
3. Ignore CIN at extraction stage, not merely hide it later.
4. Extract `Nom` and `Prénom` for the user-selected name-search flow; do not store CIN or use matricule as an account key.
5. Create context-scoped name candidates only from exact normalized names; do not create verified identities or fuzzy merges.
6. Preserve raw mark and state classification.
7. Treat unknown/hash dates as unknown.
8. Keep original document ID, hash, page and row pointer.
9. Quarantine uncertain rows.
10. Do not commit the ZIP, PDFs or real student rows to source control.


## 7. Owner clarification received after the ZIP audit

The project owner confirms that grade sheets in the configured Drive collection follow the same logical table format. The implementation should therefore use one primary parser profile (`ISIMM_STANDARD_GRADE_SHEET_V1`) rather than designing separate parser profiles for each programme family.

This owner confirmation is a product/source-owner statement, not an independent visual audit of every live Drive PDF. Keep validation of headers, name columns, grade column, page continuation and row geometry. Quarantine deviations rather than silently forcing them through the standard parser.

The owner also selected name-based account linking, implemented as **name-only anonymous sign-in**: a visitor searches candidate names through the public `/api/names/search` endpoint, explicitly selects one candidate, and the server starts/reuses an anonymous Supabase Auth session with one active `self_claimed_unverified` claim (no email/password student account; `/sign-up` redirects to `/sign-in`; D1, D3, D4). This is not student identity verification; real-data legal/privacy/Vercel Hobby gates remain unresolved (D5). See `../DECISIONS.md`, `RELEASE_CHECKLIST.md` and `NAME_BASED_ACCOUNT_LINKING.md`.
