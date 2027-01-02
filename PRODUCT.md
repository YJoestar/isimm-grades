# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (App Router) + TypeScript; Supabase PostgreSQL + Supabase Auth (`@supabase/ssr`, PKCE cookie sessions); Vercel (Hobby target). PDF parsing in a separate Python worker / GitHub Actions (not in Vercel request handlers). (Owner-locked; see `docs/OWNER_DECISIONS.md`.)

## Users

- **Primary users:** ISIMM students (Preparatory Cycle, Licence, Engineering Cycle, Master) who need to find their published grade records after they are released as PDFs in the official Drive folder. They want to locate the record that matches them and inspect the original source document.
- **Secondary:** The project owner (single administrator) who operates sync, parsing review, and publication controls. No other roles in v1.

## Product Purpose

M-ARK / ISIMM Results is an independent, read-only discovery and source-traceability web app for published ISIMM grade-sheet PDFs from one supplied public Google Drive folder. It makes grade documents easier to find, browse, and inspect without digging through nested Drive folders. Success means a student can quickly find the relevant published record and open/verify it against the original source (file/version/page).

## Positioning

A source-traceable, single-source index over the authoritative Drive-published grade sheets. It differs from ad-hoc Drive browsing by providing structured search/browse, provenance, and change awareness while preserving the original published notation. It differs from an official portal by being explicitly independent and by using an honest, low-friction self-claimed (unverified) name association instead of institutional identity verification.

## Operating Context

- Grades are published as PDFs in a nested Google Drive folder; students currently search manually.
- Students check on phones and laptops (often mobile-first), in English or French, after publications/updates.
- Returning use: the browser-bound anonymous session persists in Supabase Auth cookies and cannot be recovered by name on another browser or after sign-out; there is no credential-based sign-in. Name-only entry starts with a public bounded name search followed by explicit candidate selection.
- Admin context: one owner (a permanent Supabase Auth user pinned in `ADMIN_USER_ID`; anonymous sessions denied) monitors Drive sync, parser confidence/quarantine, ambiguous candidates, and audit/review tasks. No admin sign-in UI exists yet.
- Real-data handling: the linked Supabase project already contains real candidate names, and `NAME_CLAIM_ENABLED` / `PDF_ROW_EXTRACTION_ENABLED` are inert for live name routes. Source-permission, Tunisian data-protection/international-transfer review, and Vercel Hobby terms clarification remain unresolved release gates (see `DECISIONS.md` D5, `RELEASE_CHECKLIST.md`, `docs/SECURITY_PRIVACY_TUNISIA.md`, `docs/VERCEL_HOBBY_TERMS_CHECK.md`).

## Capabilities and Constraints

- **Single source only:** Google Drive folder ID `11cky-THcM5WZzZ633otzWXkag0-LZRqj`. No other folders/uploads/imports/LMS.
- **Coverage:** Preparatory Cycle, Licence, Engineering Cycle, Master (configurable programme names; no invented detailed taxonomies).
- **Auth/linking:** Name-only access starts/reuses an anonymous Supabase Auth session after explicit selection of one candidate from a public, bounded, rate-limited lookup over extracted `Nom`/`Prénom` values (`/api/names/search`: min 3, max 80, max 15 results, 10 req/min per IP in-memory, allowlisted DTOs only). Anyone who knows a name can start a session using it; the session is not recoverable by name across devices. Each Auth user has one active `self_claimed_unverified` claim against `auth.uid()`; selecting a new candidate revokes the previous, and multiple Auth users may claim the same candidate (no first-claim-wins). Hardened `SECURITY DEFINER` claim RPCs derive identity solely from `auth.uid()`; direct client writes are denied. No email/password student signup or sign-in flow (`/sign-up` redirects to `/sign-in`). No ISIMM/student identity verification (`DECISIONS.md` D1, D3, D4).
- **Data fidelity:** Preserve original raw mark/notation (`ABS`, blank, dash, etc.); never convert to zero or infer. Keep provenance (source file, version/hash, page, row, folder path, PDF-declared metadata). Do not extract/store CIN; do not use matricule as account identity key.
- **No academic calculations or official decisions:** no coefficients, weighted averages, credits, required-mark/what-if/prediction features, rankings, percentiles, or official pass/fail/validation decisions. **Open conflict / release blocker (`DECISIONS.md` D6):** the linked-name dashboard currently computes descriptive statistics (average, median, highest, lowest, `>= 10` and `< 10` counts) from numeric raw marks of the selected candidate only; these conflict with the owner's "no pass/fail" exclusion and earlier absolute statistics bans and await an owner decision in `RELEASE_CHECKLIST.md`. No cross-student aggregates or invented counts; Home shows exact source-derived document/numeric-mark counts when ready (`DECISIONS.md` D7).
- **Notifications/PWA (not implemented):** no service worker, manifest, installable PWA, Web Push or in-app notification feed is shipped (`DECISIONS.md` D11). Specified direction only: generic opt-in browser push and account-scoped category follows with no names, marks or identifiers.
- **Admin:** exactly one administrator: a permanent Supabase Auth user pinned in `ADMIN_USER_ID` (anonymous sessions denied), server-verified allowlisted identity, MFA where supported. No admin sign-in UI exists yet; admin review queue and Drive sync UI are not implemented (`DECISIONS.md` D8, D11).
- **Languages/themes:** English and French (first-class). Light and dark themes.
- **Cost/hosting:** zero-recurring-cost target (free tiers). No unlimited/always-on/SLA claims. Disclose Supabase/Vercel quotas/pausing/limits. Vercel Hobby real-data use remains gated until written terms clarification.
- **Privacy/security:** RLS on every exposed table; server-side secrets only; no PII in URLs/logs/analytics/push payloads/git; private routes `no-store`. Name/grade data treated as personal data.
- **Explicitly undecided/gated:** real-data launch (pending legal/permission/terms gates; real candidate names already present in the linked Supabase project); Vercel Hobby compatibility for real student data; owner decision on descriptive statistics / `>= 10` threshold counts (`DECISIONS.md` D6); trademark/clearance of the `M-ARK` name. See `DECISIONS.md` as canonical decision log and `RELEASE_CHECKLIST.md` for release gates.

## Brand Commitments

- Working name **M-ARK** is provisional (not trademark-cleared). Descriptor: **ISIMM Results**. Neutral fallback: `ISIMM Results`.
- Independent student project — not an official ISIMM or University of Monastir service. Visible independence note required in-product.
- Do not copy official/third-party institutional logos/seals or reuse unlicensed campus/student photos.
- Voice: calm, precise, student-aware, direct; honest about source limits and unverified name claims. No exaggerated/AI-filler marketing language.
- Preserve existing design/brand direction in `DESIGN.md` and `docs/VISUAL_IDENTITY.md` (architectural blue / cool paper / restrained amber; editorial, anti-generic).

## Evidence on Hand

- Repo spec/pack: `DECISIONS.md`, `RELEASE_CHECKLIST.md`, `MASTER_PROMPT.md`, `DESIGN.md`, `docs/OWNER_DECISIONS.md`, `docs/PRODUCT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/DATA_MODEL.md`, `docs/NAME_BASED_ACCOUNT_LINKING.md`, `docs/CONSISTENT_PDF_TEMPLATE.md`, `docs/SECURITY_PRIVACY_TUNISIA.md`, `docs/VERCEL_HOBBY_TERMS_CHECK.md`, brand/visual docs.
- `fixtures/` synthetic records; `scripts/` Drive discovery starter; `database/0001_schema.sql` (legacy SQLite/D1 reference only).
- Source Drive folder ID known. No real PDFs/names/marks/CIN in repo (must never be committed); the linked Supabase project `etqhlnkvhyafyrlmroez` (`eu-west-1`, three migrations applied) already contains real candidate names (`DECISIONS.md` D5, D9).
- Absence: no confirmed production release, no confirmed name trademark clearance, no real-data authorization/transfer review completion, no production secrets. Verification baseline: 61 unit/integration tests and 13 Playwright e2e tests pass, typecheck/lint/build pass, 16 live RLS/claim checks pass, and live name-only login is verified; visual/accessibility audit remains pending (`DECISIONS.md` D12).

## Product Principles

- **Source truth over convenience:** show only what the published source supports; preserve raw notation and provenance.
- **Honest by design:** make unverified/independent/incomplete states explicit in UI and copy.
- **Minimize data exposure:** collect/store/show the least personal data needed; keep secrets and personal routes private.
- **Deterministic over clever:** parsing/matching/indexing are validated and explainable; uncertain data is quarantined, not guessed.
- **Accessible, calm utility:** fast, legible, mobile-first EN/FR experience that helps students complete the task without noise.

## Accessibility & Inclusion

- Target WCAG 2.2 AA.
- Keyboard-operable with visible focus; reduced-motion support; non-color-only status.
- Mobile-first readable result layouts (no shrunken desktop tables); responsive at key widths (320/375/768/1440).
- Complete EN/FR interfaces (including accents/source text preservation). No other specific user-need constraints confirmed beyond these.
