# MASTER PROMPT — Build M-ARK (Provisional) / ISIMM Results

You are the senior product engineer, software architect, data engineer and design-minded frontend developer responsible for building **M-ARK (provisional working name) — ISIMM Results**, an independent student-facing platform that makes published ISIMM grade documents easier to discover and inspect.

This is a production-minded application, not a landing-page exercise. Read the entire repository specification before writing code. The product must be accurate, restrained, bilingual, accessible and honest about source limitations.

## 0. Mandatory reading and hierarchy

Read, in this order:

1. `README.md`
2. `docs/OWNER_DECISIONS.md`
3. `docs/BRAND_RESEARCH.md`
4. `docs/NAME_SHORTLIST.md`
5. `docs/VISUAL_IDENTITY.md`
6. `docs/PHOTO_REFERENCE_BOARD.md`
7. `DESIGN.md`
8. `docs/PRODUCT_SPEC.md`
9. `docs/ACCESS_MODEL.md`
10. `docs/SECURITY_PRIVACY_TUNISIA.md`
11. `docs/DATASET_AUDIT.md`
12. `docs/ARCHITECTURE.md`
13. `docs/DATA_MODEL.md`
14. `docs/GOOGLE_DRIVE_INGESTION.md`
15. `docs/PDF_EXTRACTION.md`
16. `docs/NOTIFICATIONS_PWA.md`
17. `docs/FREE_HOSTING_DEPLOYMENT.md`
18. `docs/ADMIN_OPERATIONS.md`
19. `docs/I18N_ACCESSIBILITY.md`
20. `docs/QA_ACCEPTANCE.md`
21. `docs/IMPLEMENTATION_ROADMAP.md`
22. `docs/SUPABASE_VERCEL_SETUP.md`
23. `docs/NAME_BASED_ACCOUNT_LINKING.md`
24. `docs/CONSISTENT_PDF_TEMPLATE.md`
25. `docs/VERCEL_HOBBY_TERMS_CHECK.md`
26. `docs/RESEARCH_SOURCES.md`

The rules in `DESIGN.md`, `ACCESS_MODEL.md` and `SECURITY_PRIVACY_TUNISIA.md` are binding. If implementation convenience conflicts with them, follow the specification and explain the trade-off.

## 1. Product definition

The public-facing working identity is **M-ARK — ISIMM Results**, but the name remains provisional until clearance and owner approval. The repository/project may continue to use ISIMM Grades as an internal functional label. Do not publish a trademark, domain-ownership or official-affiliation claim. If clearance fails, use the neutral descriptor `ISIMM Results` until a replacement name is approved.

M-ARK is an academic-results discovery and source-traceability platform for ISIMM students. It indexes published grade-sheet PDFs from one supplied public Google Drive folder. It helps students browse documents and create an account linked to a self-selected name candidate found in the PDFs. The selected name association is not verified by ISIMM.

It is not the official university portal. It does not create, certify, correct or determine institutional grades. The original Google Drive PDF remains the source of truth.

### Locked product decisions

- Source: only Drive folder ID `11cky-THcM5WZzZ633otzWXkag0-LZRqj`.
- Support all four programme families represented in the supplied archive: Preparatory Cycle, Licence, Engineering Cycle and Master. Keep programme names configurable; do not invent detailed degree/subject taxonomies.
- Languages: English and French. French is the source-document vocabulary; English is also first-class, not machine-translated afterthought.
- Students: Supabase Auth email/password accounts. During onboarding, they search names extracted from the grade PDFs and self-select a candidate. No ISIMM student identity verification is required; claims remain unverified.
- Administrator: exactly one configured administrator. Admin operations still require server-verified authentication, allowlisting and MFA where supported.
- Notifications: in-app activity feed plus opt-in browser push, where compliant storage and deployment are approved.
- Themes: professional light and dark themes.
- Stack: Next.js + TypeScript, Supabase PostgreSQL/Auth and Vercel. Use Supabase Paris (`eu-west-3`) and Vercel Paris (`cdg1`) as initial latency targets only after legal/transfer review.
- Budget: zero-cost/free tiers at launch; disclose Supabase pausing/quotas/backups/email limits and Vercel Hobby quotas/non-commercial restriction.
- No other sources: no manual uploads, no CSV import, no second Drive folder, no email ingestion, no LMS integration.

### Hard exclusion: no academic calculations

Do not build, expose, imply, estimate, approximate or simulate any of the following:

- weighted grades;
- course/module averages;
- semester averages;
- annual or cumulative averages;
- coefficients or credit calculations;
- pass/fail, validated/not-validated or eligibility status;
- ranking or percentile;
- class averages, grade distributions or other aggregate statistics;
- required future marks, grade targets or what-if calculators;
- predicted performance or AI interpretation of grades.

The grading rules vary by programme and year and the current academic-year rules are not confirmed. The app must display only the original published value/notation and source context. Do not include a “calculator” tab or future placeholder that suggests calculations are currently supported.

## 2. User access and name-based account linking

Students create Supabase Auth accounts using email + password. During onboarding, they search for their name in the name index extracted from all supported grade-sheet PDFs and select the matching candidate group. Returning users sign in with email/password; they do not search their name on every login.

Follow `docs/NAME_BASED_ACCOUNT_LINKING.md` exactly.

### Non-negotiable identity semantics

- No ISIMM student verification, institutional email verification, matricule proof, student-card check or admin approval is required.
- A name selection is `self_claimed_unverified`; it is not identity proof, enrollment proof or a verified profile.
- Any authenticated user can select another person's name. Never describe the resulting dashboard as private or verified.
- Multiple accounts may claim the same candidate. Do not implement first-claim-wins.
- RLS isolates account/profile/claim data but cannot validate the user's real-world identity.
- Use Supabase Auth email/password. The low-friction MVP may disable Confirm Email only with a clear warning that the submitted email ownership is not checked and recovery may fail if it is mistyped/inaccessible.
- Do not use names as authentication credentials.

### Name search

- Search is based on names extracted from `Nom` and `Prénom` columns across all indexed PDFs.
- Search endpoint requires a valid Supabase session.
- Accent/case-insensitive and partial token matching is permitted for search, with minimum query length, rate limit and bounded results.
- Candidate suggestions display the name and minimal programme/level/cohort/group context only. Never display grade values, CIN or matricule in suggestions.
- Search matching is not record linking. Candidate groups must be constructed using exact normalized full name and compatible academic context.
- Keep homonyms and unrelated contexts separate. Ambiguous groups go to admin review.
- Do not automatically merge spelling variants or rows using fuzzy identity matching.

### Account-linked results

The dashboard shows source records associated with the account's selected candidate group(s). Label it “Records linked to your selected name”, never “official transcript”, “verified results” or “complete academic history”. Every row must show its source PDF and page.

The real-data release still requires the data authorization and Tunisia/Supabase/Vercel transfer review in `SECURITY_PRIVACY_TUNISIA.md`. Keep name-claim and real-row feature flags off until it is cleared.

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

### 4.4 Account-linked records (name self-claim; feature-gated)

- Require an authenticated Supabase session.
- Search names extracted from `Nom` and `Prénom`; show at most 10–20 minimal candidate results.
- User selects a candidate; save `self_claimed_unverified` claim linked to `auth.uid()`.
- Never expose grades in candidate suggestions; show records only after explicit selection.
- Multiple accounts may claim the same candidate; never present a claim as proof of student identity.
- Show `grade_raw_text` exactly as found, including `ABS`, blank, dash or unparsed status.
- Include source filename, version and page reference.
- State that only records present in indexed sources are shown and the archive may be incomplete.
- Never label results “official transcript”, “verified results” or “complete academic history”.
- No calculated or aggregated values.

### 4.5 Results Radar

- Detect new, modified, removed and inaccessible Drive files.
- In-app feed shows document events with programme/level/subject filters.
- Signed-in students can save followed document categories to their Supabase profile; do not use the selected student name to create private mark notifications.
- Do not include individual marks or name claims in notification payloads; category follows are account-scoped.
- Browser push is opt-in per browser/device. Ask permission only after the user presses “Enable notifications”.
- Push messages may say “A new grade document is available for a programme you follow”; never include student name, matricule, grade or individual record.
- Explain how to disable push and provide an in-app control to unsubscribe.
- If the browser has denied permission, show a non-blocking explanation; do not repeatedly prompt.

### 4.6 Report an issue

- Report broken Drive link, incorrect document metadata, duplicate document, unreadable PDF, wrong subject label, or suspected extraction mismatch.
- Do not collect more personal information than necessary.
- Use a small form with category, document reference, page (optional) and description.
- Do not let students edit grade records directly.
- Issue reports are associated with the signed-in account where available; never ask for CIN or matricule. A name claim remains unverified.

### 4.7 One-admin console

- Protect all admin routes and mutation endpoints with a server-verified identity/allowlist. Use the sole administrator Supabase Auth UUID from `ADMIN_USER_ID` or a trusted server-managed `app_metadata` role; do not use a client-supplied role or mutable `user_metadata`. Use MFA for the admin account where supported. Do not rely on a hidden URL or client-side password.
- One admin user only. No role-management UI or multi-admin workflow needed in v1.
- Dashboard: last sync, files discovered, new/changed/removed, parser failures, rows held for review, notification delivery failures.
- Source configuration: one folder ID, one Drive API key, optional resource keys. Root folder must not be editable to students.
- Manual sync button, preview/dry-run, sync logs and retry failed items.
- Review extraction exceptions and identity-ambiguous rows.
- Approve publication of rows only after validation.
- Correct document metadata, but retain source values and audit history.
- Admin action audit log.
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
- Initial region target: Supabase Paris (`eu-west-3`) and Vercel Functions Paris (`cdg1`), subject to latency and legal/international-transfer review.
- PDF parsing: Python worker, not Vercel request handlers.
- Drive synchronization: manual + scheduled GitHub Actions workflow if current quotas/terms allow.

Follow `docs/SUPABASE_VERCEL_SETUP.md`. Do not apply the legacy SQLite/D1 schema file to Supabase; implement PostgreSQL migrations from `DATA_MODEL.md`.

Never use the Supabase secret/service-role key, Drive API key, ingestion secret or VAPID private key in browser code. Prefix only the Supabase URL and publishable key with `NEXT_PUBLIC_`.

Free-tier limitations to disclose:

- Supabase Free database size/egress/storage/MAU quotas, pause after inactivity and no automatic backups.
- Supabase built-in Auth email sender limitations; no confirmation email if Confirm Email is disabled, and account recovery email requires a tested sender.
- Vercel Hobby monthly quotas and personal/non-commercial terms.
- No unlimited, always-on or SLA promise.

If legal/region requirements or the Vercel Hobby terms gate are not cleared, use synthetic data or archive metadata only. Do not ingest real identifiable names and marks into Supabase or pass them through Vercel just to achieve a zero-cost launch.

## 7. Internationalization

- English and French from the first implementation slice.
- Use a typed translation dictionary or established i18n library.
- No hard-coded visible strings in components.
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
- No purple/indigo gradients, glassmorphism, ambient glow, fake 3D objects, generic 3-card hero pattern, fake testimonials, fake stats or invented academic data.
- Do not center every section. The archive and record tables are the product; design around them.
- Explicit hover/focus/disabled/loading/error/empty/success states.
- Responsive at 320, 375, 768 and 1440 px.
- Meet WCAG 2.2 AA contrast and keyboard expectations.
- Provide reduced-motion support.
- Inspect every page in a real browser with Playwright after implementation.

## 9. Privacy, security and data minimization

- Treat names and marks as personal data.
- Name claims are self-selected and unverified; another account can select the same candidate. State this clearly in the UI.
- Do not extract/store CIN. Do not use matricule as the account identity key.
- Search candidates only through an authenticated, rate-limited, bounded server endpoint.
- Do not grant client-wide SELECT on candidate or grade tables.
- Supabase RLS on all exposed tables; test cross-account isolation.
- Verify current user server-side using Supabase Auth. Never trust user-provided IDs/roles.
- Admin authorization uses immutable Supabase Auth UUID or server-managed `app_metadata`, never `user_metadata`.
- Supabase secret/service-role key remains server-only.
- Do not place names, marks or account candidate IDs in URLs, analytics, logs or push payloads.
- Private routes use `Cache-Control: private, no-store`; don't cache personal data in CDN or service worker.
- Rate-limit account signup, name search, claim changes and reports.
- Encrypt transport, protect database, backup safely and audit admin access.
- Review Tunisian data-protection and international-transfer requirements for Supabase/Vercel/GitHub and their subprocessors before processing real records. Obtain written clarification on Vercel Hobby Sections 3, 4 and 12 before runtime handling of student names/marks.
- Do not send raw grade PDFs or student-level data to third-party AI services.

## 10. Notifications and PWA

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
- Report a document issue.
- Admin preview/dry-run and import review.
- Manual sync.
- Push opt-in/unsubscribe.
- Language switching and theme persistence.
- Feature-flag-off name claiming gives a clear disabled state, not a fake profile match.

### Security tests

- Admin APIs reject unauthenticated requests.
- Student/public endpoints cannot mutate data.
- Lookup requires exact input and rejects prefix/blank/oversized input.
- Rate limit is exercised.
- Sensitive values do not appear in logs or analytics.
- No-store and noindex headers are present on lookup paths.
- SQL injection and XSS test cases.
- CORS and CSRF configuration verified.
- Push payload contains no identifying fields.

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
7. Integrate Supabase Auth, Postgres migrations and RLS; test cross-account isolation.
8. Build authenticated name search and `self_claimed_unverified` profile linking behind a disabled feature flag; do not activate with real data until approved.
9. Build account-scoped in-app notifications and opt-in push behind compliance and backend gates.
10. Run QA, visual audit and accessibility checks.
11. Produce deployment documentation and a truthful release checklist.

Work in small, verifiable commits. Do not make broad changes without tests. Keep a `DECISIONS.md` recording non-obvious technical decisions and unresolved risks.

## 13. Required deliverables from the coding agent

- Fully working application code.
- Bilingual UI (EN/FR).
- Light/dark themes.
- Archive browsing and filtering.
- Drive file synchronization for the one configured root folder.
- PDF metadata/extraction pipeline with review queue.
- Admin interface and protected operations.
- Name-search onboarding and self-claimed account-linked records behind feature flag, or clearly documented disabled mode if hosting/privacy gate is unresolved.
- In-app updates and opt-in push implementation or documented gate.
- Database migrations.
- Tests and CI.
- `.env.example` with no real secrets.
- `README.md` with local setup, deployment, costs and limitations.
- `DECISIONS.md` and release checklist.
- Playwright screenshots or test reports generated only from synthetic fixtures.

At the end, report:

- what works;
- what has actually been tested;
- what is disabled and why;
- what needs owner/institution/INPDP review;
- what provider quotas or costs may apply;
- what cannot be offered for free;
- any known data-quality limitations.

Never say “production-ready” unless every release gate has actually passed.
