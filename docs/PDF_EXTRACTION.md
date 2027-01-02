# PDF Extraction, Validation and Publication

The owner confirms that grade-sheet PDFs share a consistent logical table format. Use one primary parser profile, `ISIMM_STANDARD_GRADE_SHEET_V1`, rather than inventing separate parsers for each programme.

Read `CONSISTENT_PDF_TEMPLATE.md` for the authoritative column, name extraction, validation, and test rules.

**Status note (2 January 2027):** This is the parser/import specification. See `../DECISIONS.md` (D5, D9, D11) and `RELEASE_CHECKLIST.md`: the linked Supabase project already contains real candidate names, legal/privacy/Vercel Hobby real-data gates remain unresolved, and the admin review queue UI / document event feed are not implemented.

## 1. Parser stack

- PyMuPDF (`fitz`) for document metadata, pages, text blocks, word coordinates and rendering.
- pdfplumber for geometry/table cross-checks where useful.
- Camelot only as an optional fallback if the confirmed template's vector/table structure is suitable.
- Tesseract only for pages without usable text; scanned pages go to review unless OCR is verified.
- Do not use generative AI to infer or fill names, marks, matricules, CIN, assessment labels or dates.

## 2. Standard parser profile

The parser profile should map the stable logical columns in the standard grade-sheet format. Determine page geometry from detected headers/table layout and avoid a brittle single absolute x-coordinate if document margins differ. Handle repeated headers and multi-page continuation.

The source fields observed in the sample include `Matricule`, `CIN`, `Nom`, `Prénom`, `Note`, `Grp.Ens` and `Grp.Exam`. Skip `CIN` before any persistent row serialization. Extract `Nom` and `Prénom` for the owner's name-based profile search, subject to the privacy/hosting release gate. Do not use matricule as an account identity key.

## 3. Pipeline

1. Validate PDF signature and MIME type.
2. Compute SHA-256 and page count.
3. Extract word coordinates per page.
4. Find standard table header and map columns.
5. Build row cell groups by geometry.
6. Extract raw name fields and raw grade cell.
7. Skip CIN; discard matricule unless separately approved.
8. Classify grade notation in the parser without calculations (dashboard descriptive statistics are separate; see D6).
9. Attach page, row, document version and parser profile.
10. Validate headers, alignment, row continuity and data types.
11. Normalize name for search separately from raw display text.
12. Build candidate groups using exact normalized names plus compatible academic context.
13. Hold ambiguous names/rows for review (target admin review queue UI not yet implemented; D11).
14. Publish only approved rows after the data-processing gate.

## 4. Required validation

- Expected headers exist and are mapped to the correct columns.
- Name columns do not overlap with grade or group columns.
- CIN is not included in serializable row data.
- Empty, `ABS`, dash, numeric zero and unparsed grade values remain distinct.
- Page header repetition is handled.
- Page/row sequence is stable.
- Name wrapping is deterministic or quarantined.
- Source date hashes or unreadable text remain unknown.
- The same document version cannot create duplicate rows.
- A same-name candidate in multiple contexts does not become one global identity.

A consistent format allows one parser, not blind trust. When any template validation fails, quarantine the document/affected page and show an admin error instead of publishing questionable marks.

## 5. Version diff

When a PDF changes:

- preserve the old document version;
- parse the new version;
- compare row fingerprints and raw values;
- route changed/missing/ambiguous rows to review;
- only publish after validation;
- create a document update event after the new version is approved (event/notification feed not implemented; D11).

## 6. Test data

Use fabricated names and marks only. Cover multiple pages, all four programme families, assessment labels, diacritics, name variants, repeated names, ABS, blank, zero, decimal formats, group metadata, hashed dates, no text layer, malformed PDFs and content changes.
