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
- Returning use: sign in to an account, view records linked to a selected name candidate, and notice new/changed indexed documents (in-app feed; opt-in browser push where supported/approved).
- Admin context: one owner monitors Drive sync, parser confidence/quarantine, ambiguous candidates, and audit/review tasks.
- Real-data handling is gated by source-permission, Tunisian data-protection/international-transfer review, and Vercel Hobby terms clarification (see `docs/SECURITY_PRIVACY_TUNISIA.md`, `docs/VERCEL_HOBBY_TERMS_CHECK.md`).

## Capabilities and Constraints

- **Single source only:** Google Drive folder ID `11cky-THcM5WZzZ633otzWXkag0-LZRqj`. No other folders/uploads/imports/LMS.
- **Coverage:** Preparatory Cycle, Licence, Engineering Cycle, Master (configurable programme names; no invented detailed taxonomies).
- **Auth/linking:** Name-only access starts an anonymous Supabase session after a bounded, rate-limited lookup over extracted `Nom`/`Prénom` values. Anyone who knows a name can start a session using it; the session is not recoverable by name across devices. Claims are stored as `self_claimed_unverified` against `auth.uid()`. No ISIMM/student identity verification. Multiple sessions may claim the same candidate; no first-claim-wins.
- **Data fidelity:** Preserve original raw mark/notation (`ABS`, blank, dash, etc.); never convert to zero or infer. Keep provenance (source file, version/hash, page, row, folder path, PDF-declared metadata). Do not extract/store CIN; do not use matricule as account identity key.
- **No academic calculations/judgments:** no coefficients, weighted/average marks, credits, pass/fail/validation, rankings/percentiles/statistics, required-mark/what-if/prediction features.
- **Notifications/PWA:** in-app activity feed + opt-in browser push (generic payloads only; no names/marks/identifiers). Installable PWA where supported; personal responses never cached.
- **Admin:** exactly one administrator; server-verified allowlisted identity (immutable Supabase UUID / server-managed `app_metadata`), MFA where supported.
- **Languages/themes:** English and French (first-class). Light and dark themes.
- **Cost/hosting:** zero-recurring-cost target (free tiers). No unlimited/always-on/SLA claims. Disclose Supabase/Vercel quotas/pausing/limits. Vercel Hobby real-data use remains gated until written terms clarification.
- **Privacy/security:** RLS on every exposed table; server-side secrets only; no PII in URLs/logs/analytics/push payloads/git; private routes `no-store`. Name/grade data treated as personal data.
- **Explicitly undecided/gated:** real-data launch (pending legal/permission/terms gates); Vercel Hobby compatibility for real student data; trademark/clearance of the `M-ARK` name.

## Brand Commitments

- Working name **M-ARK** is provisional (not trademark-cleared). Descriptor: **ISIMM Results**. Neutral fallback: `ISIMM Results`.
- Independent student project — not an official ISIMM or University of Monastir service. Visible independence note required in-product.
- Do not copy official/third-party institutional logos/seals or reuse unlicensed campus/student photos.
- Voice: calm, precise, student-aware, direct; honest about source limits and unverified name claims. No exaggerated/AI-filler marketing language.
- Preserve existing design/brand direction in `DESIGN.md` and `docs/VISUAL_IDENTITY.md` (architectural blue / cool paper / restrained amber; editorial, anti-generic).

## Evidence on Hand

- Repo spec/pack: `MASTER_PROMPT.md`, `DESIGN.md`, `docs/OWNER_DECISIONS.md`, `docs/PRODUCT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/DATA_MODEL.md`, `docs/NAME_BASED_ACCOUNT_LINKING.md`, `docs/CONSISTENT_PDF_TEMPLATE.md`, `docs/SECURITY_PRIVACY_TUNISIA.md`, `docs/VERCEL_HOBBY_TERMS_CHECK.md`, brand/visual docs.
- `fixtures/` synthetic records; `scripts/` Drive discovery starter; `database/0001_schema.sql` (legacy SQLite/D1 reference only).
- Source Drive folder ID known. No real PDFs/names/marks/CIN in repo (must never be committed).
- Absence: no deployed app, no confirmed name trademark clearance, no real-data authorization/transfer review completion, no production secrets.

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
