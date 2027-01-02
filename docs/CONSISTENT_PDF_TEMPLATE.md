# Standard Grade-Sheet PDF Template and Import Rules

**Owner confirmation:** The grade sheets in the configured source folder follow the same table format. Build one primary parser profile for that common format.

**Important qualification:** A consistent logical template does not mean every PDF has identical page count, coordinates, fonts, line wrapping, metadata completeness or text-extraction quality. Keep structural validation and exception handling.

**Status (2 January 2027):** Parser specification. See `../DECISIONS.md` (D5, D6, D11) and `RELEASE_CHECKLIST.md`: real-data release gates are unresolved, the admin review queue UI is not implemented, and the linked dashboard computes descriptive statistics from numeric marks as an open owner decision.

## 1. Parser decision

Use one primary deterministic parser profile:

`ISIMM_STANDARD_GRADE_SHEET_V1`

Do not build a collection of speculative per-programme parsers at the beginning. First inspect representative files from all four programme families and a range of assessment labels. Confirm that the same column/header pattern holds, then implement one parser with configuration for small known variants (for example a header repeated on each page).

The parser should use PDF text and word coordinates (PyMuPDF, with pdfplumber as a cross-check/fallback where needed). Do not split a flattened text string on whitespace and assume column order survived.

## 2. Expected logical row fields

The sampled format exposes the following logical columns:

| Source column | Treatment |
|---|---|
| Matricule | Do not use as student account identity. Do not expose in name search. Store only if a separately approved operational need exists; default is not to persist it. |
| CIN | Never extract into persistent data, logs, debug output, search index or fixtures. |
| Nom | Preserve raw text; use for full-name search and candidate association (real-data release gate unresolved; D5). |
| Prénom | Preserve raw text; use for full-name search and candidate association after privacy approval. |
| Note | Preserve exact raw notation and classify without calculation. |
| Grp.Ens | Optional contextual metadata for candidate disambiguation when needed. |
| Grp.Exam | Optional contextual metadata for candidate disambiguation when needed. |

Document-level metadata may include programme/parcours, niveau, matière, assessment label, date, enseignant and semester. Keep these fields distinct from Drive folder path metadata.

## 3. Extraction sequence

1. Confirm MIME type and PDF signature.
2. Compute a SHA-256 content fingerprint.
3. Read page count and basic PDF metadata.
4. Extract words/blocks with page coordinates.
5. Identify the known header labels and map column boundaries.
6. Confirm the table has the expected logical columns, including the two name columns and the grade column.
7. Detect rows using coordinate bands and continuation rules.
8. Join first and family name fields according to the source columns while preserving both raw fields.
9. Skip the CIN column before building any row object or debug output.
10. Preserve grade cell raw text and classify it as numeric, absence, blank, dash, not applicable or unparsed.
11. Attach document version, page number and source row number to each extracted row.
12. Run row, page and document validation.
13. Route ambiguous data to review (admin review queue UI not implemented; D11); publish only when the row and document meet the approved validation policy.

## 4. Name extraction and indexing

Because account linking uses names from the PDFs:

- Extract `Nom` and `Prénom` into separate raw fields.
- Build `full_name_raw` with a documented display order (normally `Prénom Nom` in the UI, while keeping the source fields separate).
- Create `name_search_normalized` for lookup only; keep raw spelling unchanged.
- Make search accent-insensitive and case-insensitive without changing the displayed source name.
- Do not add CIN or matricule to name suggestions.
- Preserve the document/page/row provenance for each name occurrence.
- Do not automatically link records solely because a fuzzy name match was found.

Detailed candidate grouping and user self-claim behavior are defined in `NAME_BASED_ACCOUNT_LINKING.md`.

## 5. Validation rules

A document/row should be held for review when:

- expected headers are missing or duplicated unexpectedly;
- the parser cannot confidently identify the name or grade columns;
- row cells fall across column boundaries or appear merged;
- a student's name wraps and cannot be reassembled deterministically;
- the grade value overlaps a different column;
- row count/page continuation checks fail;
- multiple rows collapse into one coordinate band;
- unexpected extra columns appear;
- the PDF text layer is absent or damaged;
- page layout deviates from the standard template.

Start with a high-confidence, admin-reviewed pilot before allowing automatic publication. After the same parser profile is demonstrated stable across representative documents, the admin may approve automatic processing for documents that pass every deterministic check. Exceptions remain quarantined.

## 6. Raw grade-state rules

| Raw source cell | Stored state | Rule |
|---|---|---|
| `0` | numeric | Preserve as a true numeric zero; never treat as blank. |
| `12,5` | numeric if locale parse is unambiguous | Preserve raw comma notation. |
| `12.50` | numeric | Preserve raw precision. |
| `ABS` | absence | Never convert to zero. |
| empty | blank | Never convert to zero. |
| `-` | dash | Do not assume zero. |
| `N/A` | not_applicable only if source semantics are clear | Otherwise unparsed. |
| unreadable/ambiguous | unparsed | Review required. |

Parsed numeric values are optional secondary metadata in the parser. The linked dashboard currently computes descriptive statistics (average, median, highest, lowest, >=10/<10 counts) from numeric raw marks of the selected candidate only; whether to keep threshold counts/averages is an **open owner conflict/release blocker** (D6). Coefficients, weighted averages, credits, rankings, percentiles, predictions and official academic decisions are excluded.

## 7. Date and semester rules

- Preserve date text exactly as printed.
- Hash placeholders such as `########` remain unknown/unparsed; do not infer dates from filenames or Drive modified times.
- Keep Drive folder semester/path and PDF-declared semester as separate fields.
- A file inside a `Semestre1` folder may declare a different semester inside the PDF; keep both.

## 8. Parser test corpus

Use synthetic/fabricated PDFs or synthetic row fixtures only. Required cases:

- each of the four programme families;
- multiple assessment labels (DS, TP, Oral and other source labels actually found);
- one-page and multi-page PDFs;
- repeated table header;
- French accents and apostrophes in names;
- hyphenated and multi-part names;
- duplicate names with different context;
- same normalized name across different levels/cohorts;
- wrapped name cell;
- decimal comma and decimal point;
- zero, `ABS`, blank and dash;
- missing/hashed date;
- no-text-layer/scanned PDF;
- malformed/truncated file;
- changed content under the same Drive file ID;
- unexpected table column/header variation.

Never commit actual student names, CIN, matricules or real marks in fixtures/screenshots/Git.
