# Implementation Roadmap — Supabase + Vercel

Build in vertical slices and keep the application runnable after each stage.

## Stage 0 — Lock decisions and release gates

- Apply Supabase + Vercel architecture from `SUPABASE_VERCEL_SETUP.md`.
- Confirm Supabase Paris (`eu-west-3`) and Vercel Paris (`cdg1`) choice after legal/latency review.
- Document that name linking is an unverified self-claim.
- Confirm processing authorization and Tunisian data-transfer position.
- Keep real row extraction/name claim off in production until the gate passes.

Acceptance: architecture decision record and go/no-go for real names/marks.

## Stage 1 — Design system and Next.js shell

- Read `DESIGN.md` and `docs/CLAUDE_DESIGN_TOOLING.md`.
- Next.js App Router + TypeScript.
- Bilingual EN/FR UI, light/dark themes, responsive design.
- Home, archive, search, document detail, auth screens and account shell using synthetic fixtures.

Acceptance: Playwright visual inspection and WCAG checks.

## Stage 2 — Supabase foundations

- Create Supabase project only after region decision.
- Implement versioned PostgreSQL migrations.
- Enable RLS on all exposed tables.
- Implement Supabase anonymous Auth sessions and `@supabase/ssr`; display the name-only impersonation and session-recovery limitations.
- Implement one admin identity using server-managed role/UUID.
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

- Supabase Auth signup/login.
- Authenticated name search (bounded/rate-limited endpoint).
- Candidate picker with minimal context and duplicate handling.
- Self-claim link with immutable `self_claimed_unverified` status.
- Account dashboard showing linked candidate rows.
- Add/revoke candidate claims.

Acceptance: two separate accounts can claim the same candidate; neither can read the other's profile/claims; notices clearly state claims are unverified. The student-identity privacy risk must be explicitly accepted before production.

## Stage 6 — Archive and admin operations

- Search/filter document metadata.
- Original Drive link and PDF page reference.
- Single-admin sync/review/import queue.
- Correction and takedown flow.
- Audit history.

Acceptance: no unreviewed ambiguous row is published; original source remains visible.

## Stage 7 — Results Radar and notifications

- In-app notifications tied to accounts.
- Category follows/preferences.
- Browser push with opt-in and unsubscribe.
- Generic payloads only.
- Never cache personal records in PWA/service worker.

Acceptance: user cannot read another account's notifications/preferences; payloads contain no marks or names.

## Stage 8 — QA and deployment

- RLS tests, parser tests, integration tests, Playwright and accessibility suite.
- Deploy synthetic preview, then approved production.
- Verify Vercel function region and Supabase region.
- Test encrypted backup/restore.
- Review free-tier quotas and Hobby non-commercial eligibility.
- Publish English/French limitations and privacy notices.

Acceptance: all release gates passed or the production release remains synthetic/archive-only.
