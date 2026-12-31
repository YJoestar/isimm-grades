# Name Extraction Results

Date: 2026-12-31
Status: Verified — 366 hits, all false positives from the course-manual archive.

## 1. What was extracted

The extractor runs on text pulled from each PDF (via pypdfium2) and applies a heuristic name detection (capitalized token sequences, heuristic first/family patterns). Against the Data Transmission archive:

- Total name-like hits: **366**
- Real student names: **0**
- False positives: **366** (technical terms, capitalized headings, acronyms, course-section labels)

## 2. Why they are false positives

The source is a course manual and exam-prep book, not a grade sheet. There are no student-name columns. The extractor still detects capitalized multi-word strings such as:

- "Carrier Sense"
- "Address Resolution"
- "Detector"
- other course-term phrases and section headings

These are not people. The pipeline quarantines them at the document-classification stage (non-grade-sheet → `review_required`) and does not publish them as usable grade-sheet candidates.

## 3. Normalization applied

Names are normalized for search with a deterministic policy:

1. Unicode NFKC normalization;
2. trim and collapse whitespace;
3. case-fold;
4. accent-insensitive search key while preserving original display spelling.

This is the same normalization used by the bounded `/api/names/search` endpoint (authenticated, minimum length, rate-limited, max results).

## 4. Search behaviour with this archive

Because there are no real student candidates, `/api/names/search` returns an empty candidate list for any query when the archive is the current source. The endpoint still enforces authentication, minimum length (default 3 chars), rate limit (default 10/min) and maximum results (default 15).

## 5. What real extraction should produce

With real grade sheets, extraction should yield:

- rows per student per assessment;
- exact normalized full names plus limited academic context (programme family, level, cohort/group where known);
- candidate groups with duplicate names kept context-separated or flagged ambiguous;
- zero CIN, no matricule-as-identity, no fuzzy merging.

Until then, the correct published result is "no usable candidates", not fabricated names.

## 6. Data-safety notes

- Never treat extractor hits as verified student names.
- Never publish names from narrative documents.
- Admin review can quarantine false positives and review real candidates after a compliant source is loaded.
