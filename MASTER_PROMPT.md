# MASTER PROMPT — Build M-ARK (Provisional) / ISIMM Results

You are the senior product engineer, software architect, data engineer and design-minded frontend developer responsible for building **M-ARK (provisional working name) — ISIMM Results**, an independent student-facing platform that makes published ISIMM grade documents easier to discover and inspect.

This is a production-minded application, not a landing-page exercise. Read the entire repository specification before writing code. The product must be accurate, restrained, bilingual, accessible and honest about source limitations.

## 0. Mandatory reading and hierarchy

Read, in this order:

1. `DECISIONS.md` (canonical decision log, aligned with shipped code)
2. `RELEASE_CHECKLIST.md` (release gates and blockers)
3. `README.md`
4. `docs/OWNER_DECISIONS.md`
5. `docs/BRAND_RESEARCH.md`
6. `docs/NAME_SHORTLIST.md`
7. `docs/VISUAL_IDENTITY.md`
8. `docs/PHOTO_REFERENCE_BOARD.md`
9. `DESIGN.md`
10. `docs/PRODUCT_SPEC.md`
11. `docs/ACCESS_MODEL.md`
12. `docs/SECURITY_PRIVACY_TUNISIA.md`
13. `docs/DATASET_AUDIT.md`
14. `docs/ARCHITECTURE.md`
15. `docs/DATA_MODEL.md`
16. `docs/GOOGLE_DRIVE_INGESTION.md`
17. `docs/PDF_EXTRACTION.md`
18. `docs/NOTIFICATIONS_PWA.md`
19. `docs/FREE_HOSTING_DEPLOYMENT.md`
20. `docs/ADMIN_OPERATIONS.md`
21. `docs/I18N_ACCESSIBILITY.md`
22. `docs/QA_ACCEPTANCE.md`
23. `docs/IMPLEMENTATION_ROADMAP.md`
24. `docs/SUPABASE_VERCEL_SETUP.md`
25. `docs/NAME_BASED_ACCOUNT_LINKING.md`
26. `docs/CONSISTENT_PDF_TEMPLATE.md`
27. `docs/VERCEL_HOBBY_TERMS_CHECK.md`
28. `docs/RESEARCH_SOURCES.md`

The rules in `DESIGN.md`, `docs/ACCESS_MODEL.md` and `docs/SECURITY_PRIVACY_TUNISIA.md` are binding. Where the specification pack and shipped code disagree, `DECISIONS.md` records the canonical current decision and `RELEASE_CHECKLIST.md` records what still blocks release; follow them and explain the trade-off.

## 1. Product definition

The public-facing working identity is **M-ARK — ISIMM Results**, but the name remains provisional until clearance and owner approval. The repository/project may continue to use ISIMM Grades as an internal functional label. Do not publish a trademark, domain-ownership or official-affiliation claim. If clearance fails, use the neutral descriptor `ISIMM Results` until a replacement name is approved.

M-ARK is an academic-results discovery and source-traceability platform for ISIMM students. It indexes published grade-sheet PDFs from one supplied public Google Drive folder. It helps students browse documents and, after explicitly selecting a name candidate found in the PDFs, start an anonymous Supabase Auth session linked to that candidate. The selected name association is unverified (`self_claimed_unverified`), not verified by ISIMM, and a name is not a credential or identity proof.

It is not the official university portal. It does not create, certify, correct or determine institutional grades. The original Google Drive PDF remains the source of truth.

### Locked product decisions

- Source: only Drive folder ID `11cky-THcM5WZzZ633otzWXkag0-LZRqj`.
- Support all four programme families represented in the supplied archive: Preparatory Cycle, Licence, Engineering Cycle and Master. Keep programme names configurable; do not invent detailed degree/subject taxonomies.
- Languages: English and French. French is the source-document vocabulary; English is also first-class, not machine-translated afterthought.
- Students: name-only anonymous Supabase Auth after explicit selection of a name candidate from the grade PDFs. No email/password student signup or sign-in flow; `/sign-up` redirects to `/sign-in`. No ISIMM student identity verification is required; claims remain `self_claimed_unverified`. See `DECISIONS.md` D1.
- Administrator: exactly one configured administrator, a permanent Supabase Auth user pinned in `ADMIN_USER_ID` (anonymous sessions denied). No admin sign-in UI exists yet; admin operations require server-verified authentication and allowlisting. See `DECISIONS.md` D8.
- Notifications: in-app activity feed plus opt-in browser push are specified but **not implemented**; no service worker, manifest, PWA, push or in-app feed is shipped. See `DECISIONS.md` D11.
- Themes: professional light and dark themes.
- Stack: Next.js + TypeScript, Supabase PostgreSQL/Auth and Vercel. The linked Supabase project `etqhlnkvhyafyrlmroez` is in `eu-west-1` with three migrations applied; Paris (`eu-west-3` / `cdg1`) was an initial latency target only, subject to legal/transfer review. See `DECISIONS.md` D9.
- Budget: zero-cost/free tiers at launch; disclose Supabase pausing/quotas/backups/email limits and Vercel Hobby quotas/non-commercial restriction.
- No other sources: no manual uploads, no CSV import, no second Drive folder, no email ingestion, no LMS integration.

### Hard exclusion: no academic calculations or official decisions

Do not build, expose, imply, estimate, approximate or simulate any of the following:

- weighted grades, coefficients or credit calculations;
- course/module, semester, annual or cumulative averages (beyond the descriptive statistics conflict noted below);
- official pass/fail, validated/not-validated or eligibility decisions;
- ranking or percentile;
- class averages, grade distributions or other aggregate statistics across students;
- required future marks, grade targets or what-if calculators;
- predicted performance or AI interpretation of grades.

The grading rules vary by programme and year and the current academic-year rules are not confirmed. The app must display the original published value/notation and source context; `ABS`, blank, dash and numeric `0` are never converted into one another. Do not include a “calculator” tab or future placeholder that suggests calculations are currently supported.

**Open conflict / release blocker (`DECISIONS.md` D6):** the linked-name dashboard currently computes descriptive statistics (average, median, highest, lowest, and counts of numeric entries `>= 10` and `< 10`) from numeric raw marks of the selected candidate only, with no coefficients, weighted averages, credits, rankings, percentiles, predictions or official decisions. Those `>= 10` / `< 10` counts and any descriptive averages conflict with the owner's "no pass/fail" exclusion and earlier absolute bans on statistics. Confirm with the owner whether to keep them or remove them before release; see `RELEASE_CHECKLIST.md`.

## 2. User access and name-based account linking

A visitor searches for their name in the name index extracted from the supported grade-sheet PDFs and explicitly selects one candidate. The server then starts (or reuses) an anonymous Supabase Auth session via `supabase.auth.signInAnonymously()` and immediately associates the selected candidate through the hardened `select_name_candidate` RPC. There is no email/password student signup or sign-in flow (`/sign-up` redirects to `/sign-in`), and the browser-bound session cannot be recovered by name on another browser or after sign-out. Follow `docs/NAME_BASED_ACCOUNT_LINKING.md` exactly, with `DECISIONS.md` D1, D3 and D4 resolving earlier contradictions.

### Non-negotiable identity semantics

- No ISIMM student verification, institutional email verification, matricule proof, student-card check or admin approval is required.
- A name selection is `self_claimed_unverified`; it is not identity proof, enrollment proof or a verified profile.
- Anyone who knows a listed name can start an anonymous session and select that candidate. Never describe the resulting dashboard as private or verified; keep this impersonability visible in product copy.
- Each Auth user has **one active** claim at a time; selecting a new candidate revokes the previous active claim, and users can clear their own selection. Multiple distinct Auth users may claim the same candidate (no first-claim-wins). See `DECISIONS.md` D3.
- RLS and hardened `SECURITY DEFINER` RPCs isolate account/claim data but cannot validate the user's real-world identity; all three claim RPCs derive identity solely from `auth.uid()` and accept no `user_id` argument, and direct client writes to `profile_name_claims` are denied.
- A name is the candidate selection mechanism, not a credential or identity proof. Do not implement a parallel email/password student flow without a new owner decision.

### Name search

- Search is based on names extracted from `Nom` and `Prénom` columns across all indexed PDFs.
- `/api/names/search` is **public**: it does not require a Supabase session because name-only sign-in has not started one yet. It is server-only, bounded (minimum query length 3, maximum 80 characters, at most 15 results, in-memory rate limit of 10 requests/minute per IP) and returns allowlisted DTOs only (`id`, `displayName`, `programmeFamilyId`, `programmeLabelEn`, `programmeLabelFr`, `levelLabel`, `cohortContext`, `groupContext`). Never return `normalized_full_name`, `source_row_count`, marks, CIN or matricule. See `DECISIONS.md` D4.
- Accent/case-insensitive and partial token matching is permitted for search, with minimum query length, rate limit and bounded results.
- Candidate suggestions display the name and minimal programme/level/cohort/group context only. Never display grade values, CIN or matricule in suggestions.
- Search matching is not record linking. Candidate groups must be constructed using exact normalized full name and compatible academic context.
- Keep homonyms and unrelated contexts separate. Ambiguous groups go to admin review.
- Do not automatically merge spelling variants or rows using fuzzy identity matching.

### Account-linked results

The dashboard shows source records associated with the Auth user's one active selected candidate. Label it “Records linked to your selected name”, never “official transcript”, “verified results” or “complete academic history”. Every row must show its source PDF and page, and raw notation must be preserved exactly.

`NAME_CLAIM_ENABLED` and `PDF_ROW_EXTRACTION_ENABLED` are **inert** for the live name search/claim routes and must not be described as protecting production from real student data (`DECISIONS.md` D5). The linked Supabase project already contains real candidate names. The real-data release still requires the data authorization, Tunisian data-protection/international-transfer review and Vercel Hobby terms clarification in `SECURITY_PRIVACY_TUNISIA.md` and `docs/VERCEL_HOBBY_TERMS_CHECK.md`; these remain unresolved release blockers in `RELEASE_CHECKLIST.md`.

## 3. Data truth and source fidelity

- Preserve source spelling, punctuation and original grade text.
- Distinguish numeric `0`, `ABS`, blank, dash, `N/A`, unknown and parsing failure.
- Never convert `ABS` to zero.
- Never fill blanks with zero or extrapolate a missing mark.
- Store the original raw mark string. A parsed decimal can be stored only as a secondary value when unambiguous and with the parser's method/confidence; UI still shows the source value.
- Preserve the source document ID, content hash/version, original filename, source folder path, source URL, PDF page and import time for every row.
- Do not infer the academic semester from the Drive folder name. Preserve folder path and the semester stated inside the PDF as two separate metadata fields.
- If a date is rendered as hashes, unreadable or absent, set it to unknown; never invent it from a filename or file creation time.
- Do not use matricule as a student account identity key. Extract raw first/family names for search, but only link source rows to candidate groups using exact normalized full name plus compatible academic context. Never fuzzy-merge identities or claim a name link is verified.
- Never store the CIN field. Do not extract it into database tables, logs, fixtures or search indexes. Extract names only for the approved name-search/profile-linking purpose.
- An uncertain row must be held for review or omitted from student lookup; it must not be published as a confident match.

## 4. Functional scope

### 4.1 Home / archive entry

- Clearly state what the tool does and that it is independent, not an official university system.
- Provide a prominent archive search.
- Present navigation by programme family and metadata actually discovered in the index.
- Show last successful synchronization time only if sourced from the system.
- Provide EN/FR language toggle and light/dark theme control.
- Include a concise source/privacy explanation.

### 4.2 Archive discovery

- Search document title, subject, programme, level, teacher and assessment type when available.
- Filter by programme family, level, academic year, folder semester, PDF-declared semester, subject and assessment label.
- Support French accents and case-insensitive matching.
- Preserve unknown metadata as “Unknown / Non renseigné”; do not silently infer.
- Use URL-synced non-sensitive filters; do not put matricules in the URL.
- Sort by name, recently changed or academic context only when the source has a reliable value.
- Show source freshness and processing status.
- Handle no results, incomplete index, inaccessible source and stale data explicitly.

### 4.3 Document detail

- Show original Drive filename and source link.
- Show metadata with a clear distinction between values read from PDF and values inferred from folder location.
- Offer PDF preview only if browser access is permitted; always retain an “Open original in Google Drive” action.
- Show page number for indexed rows and link to the PDF/page where supported.
- Show last modified timestamp, content hash/version identifier and last indexing time.
- If a file was replaced, mark the current version and retain prior extraction history internally.
- Never copy the PDF into public frontend assets or the Git repository.

### 4.4 Account-linked records (name self-claim)

- Public, bounded name search (`/api/names/search`); show at most 15 minimal candidate results.
- On explicit selection, start/reuse an anonymous Supabase Auth session and save one active `self_claimed_unverified` claim linked to `auth.uid()` via the hardened `select_name_candidate` RPC; selecting a new candidate revokes the previous claim. Direct client writes to claim/candidate/grade tables are denied.
- Never expose grades in candidate suggestions; show records only after explicit selection.
- Multiple Auth users may claim the same candidate; never present a claim as proof of student identity.
- Show `grade_raw_text` exactly as found, including `ABS`, blank, dash or unparsed status.
- Include source filename, version and page reference.
- State that only records present in indexed sources are shown and the archive may be incomplete.
- Never label results “official transcript”, “verified results” or “complete academic history”.
- **Current dashboard analytics and open decision (`DECISIONS.md` D6):** descriptive statistics (average, median, highest, lowest, `>= 10` and `< 10` counts) are computed from numeric raw marks of the selected candidate only, with no coefficients, weighted averages, credits, rankings, percentiles, predictions or official decisions. The `>= 10` / `< 10` threshold counts and any descriptive averages conflict with the owner's "no pass/fail" exclusion and are an open owner decision / release blocker in `RELEASE_CHECKLIST.md`.

### 4.5 Results Radar (specified, not implemented)

Not implemented in `src/` as of 2 January 2027 (`DECISIONS.md` D11); do not advertise as working. Future direction only:

- Detect new, modified, removed and inaccessible Drive files.
- In-app feed shows document events with programme/level/subject filters.
- Account-scoped category follows only; never use the selected student name to create private mark notifications.
- Do not include individual marks or name claims in notification payloads.
- Browser push is opt-in per browser/device; ask permission only after the user presses “Enable notifications”, with generic messages and an unsubscribe control.
- If the browser has denied permission, show a non-blocking explanation; do not repeatedly prompt.

### 4.6 Report an issue (specified, not implemented)

Not implemented in `src/` as of 2 January 2027 (`DECISIONS.md` D11); do not advertise as working. Future direction only: report broken Drive link, incorrect document metadata, duplicate document, unreadable PDF, wrong subject label, or suspected extraction mismatch; collect minimal personal information; never ask for CIN or matricule; do not let students edit grade records directly.

### 4.7 One-admin console (partially implemented)

- Protect all admin routes and mutation endpoints with a server-verified identity/allowlist. Anonymous Supabase Auth sessions are denied; admin access requires a permanent Supabase Auth user whose immutable UUID is pinned in `ADMIN_USER_ID` (or a trusted server-managed `app_metadata` role), never a client-supplied role or mutable `user_metadata`. Use MFA for the admin account where supported. Do not rely on a hidden URL or client-side password.
- One admin user only. No role-management UI or multi-admin workflow needed in v1.
- No admin sign-in UI exists yet; `/admin/import` and `/api/import/*` return 403 until the permanent admin user is authenticated through a Supabase-provided flow (`DECISIONS.md` D8).
- Currently shipped: `/admin/import` with run/history/retry API routes. **Not implemented (`DECISIONS.md` D11):** admin review queue, Drive metadata sync UI, dry-run/preview UI, dashboard of parser failures and notification delivery failures, and admin metadata/audit UI.
- Never allow admin UI to alter institutional grade values as if correcting the source; only correct this application's extraction/index representation with reason and source evidence.

## 5. Data ingestion and extraction

- Use Google Drive API `files.list` with a parent-folder query, pagination, recursive traversal and shared-drive parameters where required.
- Respect `resourceKey` / `X-Goog-Drive-Resource-Keys` for link-shared resources.
- Do not bypass permissions, access controls, download restrictions or CAPTCHA.
- Respect `capabilities.canDownload`; if download is disallowed, index only metadata and provide the original link where accessible.
- Support only PDF files for grade-row extraction in v1. Other file types can be listed as unsupported, not silently converted.
- Download and parse in the separate Python worker/GitHub Actions job, not in a Vercel request handler.
- Use PyMuPDF for document metadata/text/word coordinates and pdfplumber or Camelot where appropriate for table reconstruction. Use OCR only as a fallback for scanned pages.
- Prefer coordinate-aware extraction over splitting plain text on whitespace.
- Use one primary parser profile `ISIMM_STANDARD_GRADE_SHEET_V1` for the owner-confirmed consistent logical template; keep deterministic validation and quarantine deviations.
- Validate column alignment, row completeness, expected headers and page consistency.
- Calculate a parser confidence score from observable checks; do not use generative AI to fill uncertain marks.
- Uncertain values go to an admin review queue.
- Store original document ID and SHA-256 content hash; process a file again only when version/hash changes or forced reprocess is requested.
- Handle file removal and access revocation distinctly. Do not immediately erase audit history; apply a documented retention policy.
- Keep the raw PDFs in Google Drive. Do not commit files or keep an uncontrolled local cache.

## 6. Architecture and cost

Use the owner-selected stack:

- Frontend/backend: Next.js App Router + TypeScript.
- Database/Auth: Supabase PostgreSQL + Supabase Auth.
- SSR session: `@supabase/ssr` cookie-backed sessions and PKCE.
- Hosting: Vercel Hobby initially, only if the project qualifies as personal/non-commercial use.
- Linked Supabase project: `etqhlnkvhyafyrlmroez` in `eu-west-1`, with all three local migrations applied (`20261230000001_foundation.sql`, `20261230000002_import_tracking.sql`, `20261231195115_name_only_session_claims_grants.sql`). Paris (`eu-west-3` / `cdg1`) was an initial latency target only, subject to legal/international-transfer review. Do not reapply migration 1 grants; migration 2 revoked broad `anon`/`authenticated` grants and migration 3 restored only minimal read and owner-scoped grants plus hardened claim RPCs (`DECISIONS.md` D9).
- PDF parsing: Python worker, not Vercel request handlers.
- Drive synchronization: manual + scheduled GitHub Actions workflow if current quotas/terms allow.

Follow `docs/SUPABASE_VERCEL_SETUP.md` and `DECISIONS.md` for the live environment. Do not apply the legacy SQLite/D1 schema file to Supabase; implement PostgreSQL migrations from `DATA_MODEL.md`.

Never use the Supabase secret/service-role key, Drive API key, ingestion secret or VAPID private key in browser code. Prefix only the Supabase URL and publishable key with `NEXT_PUBLIC_`.

Free-tier limitations to disclose:

- Supabase Free database size/egress/storage/MAU quotas, pause after inactivity and no automatic backups.
- Supabase Auth email sender limitations are not used by the name-only student flow; a permanent admin Auth user must be provisioned outside the app's sign-in path.
- Vercel Hobby monthly quotas and personal/non-commercial terms.
- No unlimited, always-on or SLA promise.

`NAME_CLAIM_ENABLED` and `PDF_ROW_EXTRACTION_ENABLED` do **not** gate the live name search/claim routes (`DECISIONS.md` D5), and the linked Supabase project already contains real candidate names. The Tunisian data-protection/international-transfer review and written Vercel Hobby terms clarification remain unresolved release blockers in `RELEASE_CHECKLIST.md`; do not describe the inert flags as protecting production from real student data.

## 7. Internationalization

- English and French from the first implementation slice.
- Use a typed translation dictionary or established i18n library.
- No hard-coded visible strings in components. **Current gap (`DECISIONS.md` D11):** account-scoped i18n dictionaries for `ProfileGradesDashboard.tsx` and `AdminImportClient.tsx` are not implemented; those components hold inline EN/FR or English-only strings.
- Preserve original French source text and do not translate student names, subject text extracted from PDFs or raw grade notation.
- Translate UI labels, navigation, help text, errors and notifications.
- Save language preference locally.
- Use locale-aware dates only when an actual date is known.

## 8. UI and visual requirements

`DESIGN.md` and `docs/VISUAL_IDENTITY.md` are mandatory. `docs/BRAND_RESEARCH.md`, `docs/NAME_SHORTLIST.md` and `docs/PHOTO_REFERENCE_BOARD.md` explain the research basis and limitations. Build the provisional M-ARK identity, not an imitation of the official institute.

- Professional, polished, elegant, architectural and precise.
- Light and dark themes.
- Architectural blue on cool paper/limestone surfaces with near-black ink and one restrained warm amber accent. These are proposed product colours, not official ISIMM colour codes.
- Editorial layouts, asymmetric grid, intentional whitespace and strong hierarchy.
- 4px spacing scale.
- 1px hairline borders, mostly 0–8px radii.
- Space Grotesk / IBM Plex Sans / IBM Plex Mono (or a documented equivalent) bundled/self-hosted.
- Avoid Inter, Roboto, Arial, Geist and Poppins as default branding.
- No purple/indigo gradients, glassmorphism, ambient glow, fake 3D objects, generic 3-card hero pattern, fake testimonials, fake stats or invented academic data. Exact source-derived document and numeric-mark counts are permitted on Home when ready, never invented numbers (`DECISIONS.md` D7).
- Do not center every section. The archive and record tables are the product; design around them.
- Explicit hover/focus/disabled/loading/error/empty/success states.
- Responsive at 320, 375, 768 and 1440 px.
- Meet WCAG 2.2 AA contrast and keyboard expectations.
- Provide reduced-motion support.
- Inspect every page in a real browser with Playwright after implementation.

## 9. Privacy, security and data minimization

- Treat names and marks as personal data.
- Name claims are self-selected and unverified; multiple Auth users can select the same candidate, and anyone who knows a listed name can do so. State this clearly in the UI.
- Do not extract/store CIN. Do not use matricule as the account identity key.
- `/api/names/search` is public (no session yet), server-only, bounded (min 3, max 80 characters, max 15 results, 10 req/min per IP in-memory) and returns allowlisted DTOs only; no marks, CIN, matricule or `normalized_full_name`.
- Do not grant client-wide SELECT on candidate or grade tables; claim mutations go only through hardened `SECURITY DEFINER` RPCs deriving identity from `auth.uid()`, with direct client writes denied (`DECISIONS.md` D3).
- Supabase RLS on all exposed tables; test cross-account isolation.
- Verify current user server-side using Supabase Auth. Never trust user-provided IDs/roles.
- Admin authorization requires a permanent Supabase Auth user (anonymous sessions denied) using an immutable UUID in `ADMIN_USER_ID` or server-managed `app_metadata`, never `user_metadata` (`DECISIONS.md` D8).
- Supabase secret/service-role key remains server-only.
- Do not place names, marks or account candidate IDs in URLs, analytics, logs or push payloads.
- Private routes use `Cache-Control: private, no-store`; don't cache personal data in CDN or service worker.
- Rate-limit public name search (best-effort per-process in-memory) and claim changes; there is no student signup endpoint to rate-limit.
- Encrypt transport, protect database, backup safely and audit admin access.
- Review Tunisian data-protection and international-transfer requirements for Supabase/Vercel/GitHub and their subprocessors before processing real records. Obtain written clarification on Vercel Hobby Sections 3, 4 and 12 before runtime handling of student names/marks.
- Do not send raw grade PDFs or student-level data to third-party AI services.

## 10. Notifications and PWA (specified, not implemented)

None of the following is implemented in `src/` as of 2 January 2027 (`DECISIONS.md` D11); treat this section as future direction, not shipped functionality or a release gate claim:

- Service worker and web manifest.
- Installable PWA with a clear offline shell; never cache personal result responses.
- In-app notifications and follow preferences are account-scoped.
- Web Push is opt-in, associated with a user and browser/device. Save minimal subscription data only after consent and after data-location review.
- Use VAPID and a maintained Node-compatible Web Push library compatible with Vercel Node.js Functions; verify current package maintenance and test payload delivery.
- Push payload generic; no student grade or identifier.
- Add subscribe/unsubscribe, expired subscription cleanup and notification delivery logs.
- iOS/iPadOS web push generally requires a Home Screen web app on supported versions; document this limitation in help UI.

## 11. Testing requirements

Create unit, integration, accessibility, security and browser tests.

### Parser tests

Synthetic fixtures must cover:

- decimal mark with comma;
- decimal mark with dot;
- integer zero;
- `ABS`;
- blank grade cell;
- missing column;
- wrapped first/last name;
- row split across a page;
- repeated header on next page;
- unknown/hashed date;
- same name in multiple contexts;
- duplicate file ID with changed content hash;
- a PDF with no text layer;
- unsupported MIME type;
- malformed/truncated PDF.

Expected parser rules must preserve raw text and never merge identities.

### Functional tests

- Browse all programme families.
- Search documents with and without accents.
- Filter by multiple metadata fields.
- Open original Drive source.
- View stale/removed documents.
- Public bounded name search and explicit candidate selection starting an anonymous session (including hash-derived UUID candidate IDs).
- One active claim per Auth user: selecting a new candidate revokes the previous, clearing works, and multiple Auth users may claim the same candidate.
- Manual sync via `/admin/import` (admin only).
- Language switching and theme persistence.
- **Not implemented (do not mark as passing):** issue reports, admin review queue/preview/dry-run/Drive sync UI, push opt-in/unsubscribe (`DECISIONS.md` D11), and feature-flag-off name claiming (`NAME_CLAIM_ENABLED` is inert for live name routes, `DECISIONS.md` D5).

### Security tests

- Admin APIs reject anonymous and unauthenticated sessions (`DECISIONS.md` D8).
- Direct client writes to `profile_name_claims` and candidate/grade tables are denied; only hardened `auth.uid()`-derived RPCs mutate claims (`DECISIONS.md` D3).
- Public name search enforces min 3 / max 80 length, max 15 results, allowlisted DTOs and per-IP in-memory rate limiting (`DECISIONS.md` D4).
- Rate limit is exercised.
- Sensitive values do not appear in logs or analytics.
- No-store and noindex headers are present on lookup paths.
- SQL injection and XSS test cases.
- CORS and CSRF configuration verified.
- Push payload contains no identifying fields (future implementation only).

### Visual/accessibility tests

- Playwright at 320, 375, 768 and 1440 px.
- Light and dark modes.
- Keyboard-only navigation.
- Focus visibility and dialog focus management.
- Contrast audit.
- Reduced-motion mode.
- Loading, empty, error and offline states.
- No horizontal overflow.

## 12. Development process

1. Audit repo and choose stack. Do not scaffold before reading the docs.
2. Create the design system and design tokens.
3. Build static archive UX with synthetic non-personal fixtures.
4. Build document metadata sync and source manifest.
5. Build robust PDF extractor with a review queue, using a local synthetic test corpus only.
6. Build admin authentication and operations.
7. Integrate Supabase Auth (name-only anonymous sessions), the three applied Postgres migrations and RLS; test cross-account isolation and hardened RPCs.
8. Ship public bounded name search and explicit candidate selection creating one active `self_claimed_unverified` claim per Auth user; `NAME_CLAIM_ENABLED` does not gate these live routes, so resolve the real-data legal/privacy/Vercel Hobby gates before release.
9. Account-scoped in-app notifications and opt-in push remain unimplemented (`DECISIONS.md` D11) behind compliance and backend gates.
10. Run QA, visual audit and accessibility checks.
11. Produce deployment documentation and a truthful release checklist.

Work in small, verifiable commits. Do not make broad changes without tests. `DECISIONS.md` is the canonical log of non-obvious technical decisions, shipped resolutions and unresolved risks; `RELEASE_CHECKLIST.md` tracks release gates and blockers.

## 13. Required deliverables from the coding agent

- Fully working application code.
- Bilingual UI (EN/FR).
- Light/dark themes.
- Archive browsing and filtering.
- Drive file synchronization for the one configured root folder.
- PDF metadata/extraction pipeline with review queue.
- Admin interface and protected operations.
- Name-only onboarding (public bounded search + anonymous session + one active `self_claimed_unverified` claim) and account-linked records; inert feature flags and unresolved real-data gates documented in `DECISIONS.md` D5 and `RELEASE_CHECKLIST.md`.
- In-app updates and opt-in push: documented as not implemented (`DECISIONS.md` D11), not advertised as working.
- Database migrations (three applied to the linked project `etqhlnkvhyafyrlmroez` in `eu-west-1`).
- Tests and CI.
- `.env.example` with no real secrets.
- `README.md` with local setup, deployment, costs and limitations.
- `DECISIONS.md` as canonical decision log and `RELEASE_CHECKLIST.md` for release gates.
- Playwright screenshots or test reports; never commit real student personal data in fixtures or artifacts.

**Verification baseline (2 January 2027, `DECISIONS.md` D12):** 61 unit/integration tests and 13 Playwright e2e tests pass; typecheck, lint and production build pass; 16 live RLS/claim checks pass (`npm run test:rls`); live name-only login verified against the linked Supabase project. The visual/accessibility audit still needs a final pass; see `RELEASE_CHECKLIST.md`.

At the end, report:

- what works;
- what has actually been tested;
- what is not implemented or disabled and why;
- what needs owner/institution/INPDP review;
- what provider quotas or costs may apply;
- what cannot be offered for free;
- any known data-quality limitations.

Never say “production-ready” unless every release gate has actually passed.
