# Implementation Roadmap — Supabase + Vercel

Build in vertical slices and keep the application runnable after each stage.

> Canonical status/decisions: `../DECISIONS.md` (D1—D12). Release gates: `RELEASE_CHECKLIST.md`. This roadmap is historical/planning context; items below are not "done" unless confirmed by shipped code and verification evidence.

## Stage 0 — Lock decisions and release gates

- Apply Supabase + Vercel architecture from `SUPABASE_VERCEL_SETUP.md`.
- Confirm/record Supabase region and Vercel function region after legal/latency review (linked project currently `etqhlnkvhyafyrlmroez`, `eu-west-1`; D9).
- Document that name linking is an unverified self-claim (D1/D3).
- Confirm processing authorization and Tunisian data-transfer position (D5).
- Keep real-data release blocked until legal/privacy/Vercel Hobby terms gates pass; do not rely on `NAME_CLAIM_ENABLED` / `PDF_ROW_EXTRACTION_ENABLED` as runtime safety gates for live name search/claim (D5).

Acceptance: architecture decision record and go/no-go for real names/marks.

## Stage 1 — Design system and Next.js shell

- Read `DESIGN.md` and `docs/CLAUDE_DESIGN_TOOLING.md`.
- Next.js App Router + TypeScript.
- Bilingual EN/FR UI, light/dark themes, responsive design.
- Home, archive, search, document detail, auth screens and account shell using synthetic/real-safe fixtures as allowed by gates.

Acceptance: Playwright visual inspection and WCAG checks.

## Stage 2 — Supabase foundations

- Create/link Supabase project only after region decision (linked: D9).
- Implement versioned PostgreSQL migrations.
- Enable RLS on all exposed tables.
- Implement name-only anonymous Supabase Auth sessions and `@supabase/ssr`; display name-only impersonation and browser-local session-recovery limitations (D1).
- Implement one admin identity using a permanent Supabase Auth user pinned server-side (`ADMIN_USER_ID`) or server-managed app_metadata role; anonymous sessions denied (D8).
- Build RLS tests before real records.

Acceptance: two-user isolation tests, auth session validation, no secret in browser bundle.

## Stage 3 — Drive discovery

- Recursive discovery of the one root folder.
- Drive pagination, resource keys, MIME type and download capability.
- Manifest, checksum/version and dry-run.
- Manual sync and scheduled sync with actual freshness status.

Acceptance: idempotent metadata sync; partial traversal cannot cause false deletions.

## Stage 4 — Standard PDF parser laboratory

- Implement `ISIMM_STANDARD_GRADE_SHEET_V1` based on `CONSISTENT_PDF_TEMPLATE.md`.
- Extract names and raw grade values; never persist CIN.
- Preserve page/row/document-version provenance.
- Build normalized name search index.
- Build candidate groups using exact normalized name + compatible context.
- Review ambiguous names/rows in admin console.

Acceptance: parser test matrix across representative programmes and multi-page files; all ambiguous cases quarantined.

## Stage 5 — Account and name-claim flow

- Name-only sign-in: explicit candidate selection starts/reuses anonymous Supabase Auth session; no email/password student flow; `/sign-up` redirects to `/sign-in` (D1).
- Public, bounded, server-only name search endpoint (no existing session), min 3 / max 80 chars / max 15 results / 10 req/min per IP best-effort, allowlisted DTO only (D4).
- Candidate picker with minimal context and duplicate handling.
- Self-claim link with immutable `self_claimed_unverified` status.
- One active self-claimed candidate per Auth user; selecting a new candidate revokes previous active row; clear-selection supported; multiple Auth users may claim same candidate (D3).
- Account dashboard shows rows for the active selected candidate only (D3).

Acceptance: two separate accounts can claim the same candidate; neither can read the other's profile/claims; notices clearly state claims are unverified and sessions are not recoverable by name. The student-identity privacy risk must be explicitly accepted before production.

## Stage 6 — Archive and admin operations

- Search/filter document metadata.
- Original Drive link and PDF page reference.
- Single-admin import/sync operations as implemented (`/admin/import` + API routes) with safe summaries (D11: no review-queue UI, Drive sync UI, or dry-run preview UI yet).
- Correction and takedown flow.
- Audit history.

Acceptance: no unreviewed ambiguous row is published; original source remains visible.

## Stage 7 — Results Radar and notifications (NOT IMPLEMENTED — D11)

- In-app notifications tied to accounts.
- Category follows/preferences.
- Browser push with opt-in and unsubscribe.
- Generic payloads only.
- Never cache personal records in PWA/service worker.

Status: specified only; no service worker/manifest/PWA/Web Push/notification feed implemented.

Acceptance (future): user cannot read another account's notifications/preferences; payloads contain no marks or names.

## Stage 8 — QA and deployment

- RLS tests, parser tests, integration tests, Playwright and accessibility suite.
- Deploy synthetic preview, then approved production only after gates pass.
- Verify Vercel function region and Supabase region.
- Test encrypted backup/restore.
- Review free-tier quotas and Hobby non-commercial eligibility.
- Publish English/French limitations and privacy notices.

Acceptance: all release gates passed or the production release remains synthetic/archive-only.
