# Name Extraction Results

Date: 2026-12-31 (status updated 2 January 2027)
Status: Verified — 366 false-positive name-like hits in the **local course-manual archive fixture only**.

**Live status (see `../DECISIONS.md` D4, D5, D9 and `RELEASE_CHECKLIST.md`):** The linked Supabase project `etqhlnkvhyafyrlmroez` already contains real candidate names and a serving `/api/names/search` + `/api/names/claim` flow. The figures below describe the local simulation archive, not the linked database. Real-data authorization, Tunisian data-protection/international-transfer review, and Vercel Hobby terms clarification remain unresolved release gates.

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

This is the same normalization used by the bounded public `/api/names/search` endpoint (no existing session required; min 3, max 80 characters, max 15 results, 10 req/min per IP best-effort in-memory, allowlisted DTO only; D4).

## 4. Search behaviour

Against the local course-manual archive alone, there are no real student candidates and `/api/names/search` returns an empty candidate list. Against the linked Supabase project, the same public endpoint returns real candidate names from the seeded `student_name_candidates` table. The endpoint enforces minimum length 3, maximum query length 80, rate limit 10 requests/min per IP (best-effort in-memory), maximum 15 results, and allowlisted DTO fields (`id`, `displayName`, `programmeFamilyId`, `programmeLabelEn`, `programmeLabelFr`, `levelLabel`, `cohortContext`, `groupContext`) with no grades, CIN, matricule or `normalized_full_name` (D4).

## 5. What real extraction should produce

With real grade sheets, extraction should yield:

- rows per student per assessment;
- exact normalized full names plus limited academic context (programme family, level, cohort/group where known);
- candidate groups with duplicate names kept context-separated or flagged ambiguous;
- zero CIN, no matricule-as-identity, no fuzzy merging.

When only the local course-manual archive is loaded, the correct published result is "no usable candidates", not fabricated names.

## 6. Data-safety notes

- Never treat extractor hits as verified student names.
- Never publish names from narrative documents.
- Admin review can quarantine false positives (target review-queue UI not implemented; D11); live search/claim operates through hardened RPCs that allow one active self-claimed candidate per Auth user (D3).
