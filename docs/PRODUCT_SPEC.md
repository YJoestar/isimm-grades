# Product Requirements Document (PRD)

**Product:** M-ARK — ISIMM Results (provisional working brand; internal project label: ISIMM Grades)  
**Status:** Name-only entry implemented; several v1 items remain unimplemented (see §10 and `DECISIONS.md` D11)
**Date:** 30 December 2026; reconciled with shipped code 2 January 2027
**Owner:** Single project administrator

## 1. Product statement

## Brand identity

The leading public-facing name is **M-ARK**, paired with the descriptor **ISIMM Results**. The name is provisional and must not be treated as legally cleared or institutionally endorsed. If name clearance fails, use the neutral descriptor `ISIMM Results` until the owner approves an alternative. Follow `BRAND_RESEARCH.md`, `NAME_SHORTLIST.md`, `VISUAL_IDENTITY.md` and `PHOTO_REFERENCE_BOARD.md`.

M-ARK (provisional working name) makes published ISIMM grade-sheet PDFs easier to search, inspect and follow. Visitors search for a name printed in the grade sheets, explicitly select one matching candidate, and start an anonymous Supabase session with one unverified self-claimed link. The name association is not verified by ISIMM.

It is an independent student-built platform, not an official university information system. Google Drive PDFs remain the source of truth.

## 2. Locked owner decisions

- Stack: Next.js + TypeScript, Supabase PostgreSQL/Auth and Vercel.
- Hosting budget: zero cost at launch; free-tier limits and legal/data-location constraints must be explicit.
- Source: one Google Drive root folder only (`11cky-THcM5WZzZ633otzWXkag0-LZRqj`).
- Coverage: Preparatory Cycle, Licence, Engineering Cycle and Master.
- PDFs: owner confirms a consistent logical grade-sheet table format; one primary parser profile with validation and exception handling.
- Accounts: name-only anonymous Supabase Auth session started only after explicit candidate selection; no email/password student flow (`/sign-up` redirects to `/sign-in`).
- Student identity verification: none. The name link is a self-claim, not proof of student identity; one active selection per Auth user, while multiple Auth users may claim the same candidate.
- Admin: one administrator, a permanent Supabase Auth user pinned in `ADMIN_USER_ID`; anonymous sessions are denied.
- Languages: English and French.
- Notifications: in-app and opt-in browser push are specified but **not implemented** (`DECISIONS.md` D11).
- Theme: professional light/dark.
- Descriptive statistics only on the selected candidate's numeric `grade_raw_text` (average, median, highest, lowest, `>= 10`/`< 10` counts); no coefficients, weighted averages, credits, rankings, percentiles or predictions. The threshold counts conflict with the owner's "no pass/fail" exclusion and are an open owner decision / release blocker (`DECISIONS.md` D6).

## 3. Roles and jobs

### Student account holder (anonymous name-only session)

- Search first/family/full name found in indexed grade sheets, then explicitly select one candidate with academic context to start or reuse an anonymous session.
- See source records and descriptive statistics associated with the one active selected candidate.
- Browse the archive independently of the personal dashboard (`PUBLIC_ARCHIVE_ENABLED`).
- Clear the active name selection and manage locale/theme preferences.
- Specified but **not implemented** (`DECISIONS.md` D11): following categories, in-app/push notifications, issue reports, PWA/installability, Results Radar.

### Administrator (one)

- Maintain the sole permanent Supabase Auth admin identity (`ADMIN_USER_ID`); anonymous sessions are denied and there is no admin sign-in UI.
- Trigger/inspect/retry import runs at `/admin/import` and `/api/import/*` (`ADMIN_SYNC_ENABLED`, bypassed in development).
- Specified but **not implemented** (`DECISIONS.md` D11): review queue, Drive metadata sync UI, dry-run/preview UI, alias curation UI, issue-report review and notification management.

## 4. Scope for v1

Implemented:

1. Anonymous Supabase Auth session started after explicit candidate selection (no email/password signup).
2. Public, bounded name search based on available name candidates extracted from the one Drive root.
3. Candidate disambiguation using minimal programme/level/cohort/group context.
4. One active `self_claimed_unverified` claim per Auth user; multiple Auth users may select the same candidate.
5. Account-scoped display of records and descriptive statistics for the selected candidate, with exact source-derived document/numeric-mark counts on the home page when ready.
6. One standard grade-sheet PDF parser profile with validation/review.
7. Document archive, search and filters (gated by `PUBLIC_ARCHIVE_ENABLED`).
8. Source document links, page/row provenance and version history.
9. Protected admin import runs/history/retry (`/admin/import`, `/api/import/*`) for a permanent admin user.
10. English/French interface and light/dark themes (account dashboard and admin import table still use inline/English-only strings).
11. One Google Drive source only.

Specified but **not implemented** (`DECISIONS.md` D11): Results Radar, in-app notification feed and opt-in browser push, issue-report form, admin review queue / Drive metadata sync UI / dry-run preview UI, installable PWA and service worker.

## 5. Explicit exclusions

- ISIMM identity verification or student-card verification.
- Student email-domain restrictions.
- Search by CIN or matricule to identify an account.
- Coefficients, weighted averages, credits, rankings, percentiles, target marks, what-if simulations, predictions or official academic decisions.
- **Open conflict / release blocker:** the shipped dashboard computes descriptive averages, median, highest, lowest and `>= 10` / `< 10` counts ("Pass (>= 10)" / "Below 10") from numeric `grade_raw_text` of the selected candidate only. This conflicts with the owner's "no pass/fail" and "no averages/statistics" exclusions; see `DECISIONS.md` D6.
- Grade editing or official correction.
- Other folders, uploads, CSV/Excel sources, LMS or ERP integrations.
- AI interpretation or prediction of marks.
- Public named leaderboards.

## 6. Core journeys

### Journey A: sign in by selecting a name

1. Search a name from the grade archive using the public, bounded suggestion endpoint.
2. Review candidate context (programme/level/cohort/group only where available).
3. Explicitly select one candidate; the server starts or reuses an anonymous Supabase session and stores one `self_claimed_unverified` claim.
4. Read the self-claim / impersonation notice; no student identity verification is performed.
5. View records linked to the selected candidate, including descriptive statistics on numeric marks.

### Journey B: find a document

1. Search or browse programme family/level/semester/subject/assessment.
2. Open document detail.
3. Review metadata provenance and source freshness.
4. Preview where permitted or open original Google Drive PDF.

### Journey C: follow updates

1. Follow a programme/level/subject category.
2. See matching document events in the in-app feed.
3. Optionally enable push permission after a clear user action.
4. Receive generic document update notifications, never personal marks.

### Journey D: admin data review

1. Run sync or inspect scheduled sync.
2. Preview added/changed/removed files.
3. Review document parser output and candidate groups.
4. Approve valid rows; quarantine ambiguous names/rows.
5. Publish approved version and document event.

## 7. Functional requirements

### Name search and account linking

- Public `/api/names/search` endpoint (no existing Supabase session required).
- Search by full or partial given/family/full name; accent- and case-insensitive.
- Minimum 3, maximum 80 characters; at most 15 results; 10 requests/minute per client IP in-memory rate limit.
- Allowlisted DTO fields only (`id`, `displayName`, `programmeFamilyId`, `programmeLabelEn`, `programmeLabelFr`, `levelLabel`, `cohortContext`, `groupContext`); never show grades, `normalized_full_name`, `source_row_count`, CIN or matricule.
- Distinct same-name contexts remain distinct.
- No fuzzy auto-linking of source rows; candidate IDs are any 8-4-4-4-12 hex PostgreSQL `uuid`.
- Each profile claim is labelled `self_claimed_unverified`; one active claim per Auth user, selecting a new candidate revokes the previous, and the user can clear the selection via hardened `SECURITY DEFINER` RPCs.
- Multiple Auth users may select the same name candidate; no first-claim-wins.
- Clear UI notice that selection is not verified by ISIMM and another person can choose the same name.

### Personal records

- Show rows linked to the selected candidate(s), grouped by source academic context.
- Preserve exact raw grade notation and `ABS`/blank/dash distinctions.
- Show original file, version, page and row source references.
- Never claim official transcript, complete history or verified identity.
- Descriptive statistics only on numeric `grade_raw_text` entries of the selected candidate (average, median, highest, lowest, `>= 10` / `< 10` counts); no coefficients, weighted averages, credits, rankings, percentiles or predictions. Threshold counts are an open owner decision / release blocker (`DECISIONS.md` D6).

### Archive

- Search document title, subject, programme, level, teacher and assessment metadata where available.
- Filters may combine and clear independently.
- Search French accents and case-insensitive text.
- Distinguish Drive folder semester from PDF-declared semester.
- Display unknown metadata as unknown rather than infer it.

### Synchronization

- Recursive Drive discovery and pagination.
- Stable file ID and SHA-256 versioning.
- Detect new, updated, renamed, removed and inaccessible files.
- Standard parser profile with validation and review queue.
- Do not publish ambiguous row/name associations.
- Idempotent re-runs.

### Notifications (specified, not implemented — `DECISIONS.md` D11)

- In-app feed for document events.
- Per-account follow preferences.
- Optional browser push, explicit opt-in.
- Generic copy only; no name, grade, matricule or individual result in push payload.
- Unsubscribe and expired endpoint cleanup.

### Admin

- One admin only: permanent Supabase Auth user pinned in `ADMIN_USER_ID` (or server-managed `app_metadata` role); anonymous sessions denied, no admin sign-in UI and no client-set role.
- Implemented: `/admin/import` with run/history/retry API routes (`ADMIN_SYNC_ENABLED`).
- Specified, not implemented (`DECISIONS.md` D11): dry-run/preview UI, parser and candidate ambiguity review queue, issue reports, notification management and audit trail UI.

## 8. Non-functional requirements

- Mobile-first and responsive at 320, 375, 768 and 1440 px.
- WCAG 2.2 AA target.
- English and French coverage.
- Light/dark theme.
- Server-only Supabase secret key and Drive key.
- Supabase RLS on all exposed tables.
- No broad `SELECT` on names/grade records.
- Personal routes use `Cache-Control: private, no-store` and `X-Robots-Tag: noindex, nofollow`, applied in `src/proxy.ts` (Next.js 16); `next.config.ts` sets `allowedDevOrigins: ['127.0.0.1']`.
- No service-worker cache (PWA/SW not implemented); no personal data in URLs, analytics, session replay or logs.
- Free-tier compatible where possible; graceful behavior on pause/quota exhaustion.
- Source provenance on every grade row.
- No production records in fixtures, screenshots, Git or preview deployments.

## 9. Important product truth

The account is authenticated anonymously, but the student-name claim is not verified. A user can claim another person's name unless an identity-verification step is introduced. The platform must never imply otherwise. This risk requires explicit owner acceptance and legal review before real-grade production launch. The linked Supabase project (`etqhlnkvhyafyrlmroez`, `eu-west-1`) already contains real candidate names and a live search/claim flow; `NAME_CLAIM_ENABLED` / `PDF_ROW_EXTRACTION_ENABLED` are inert for those routes, so Tunisian data-protection/international-transfer and Vercel Hobby terms remain unresolved release gates (`DECISIONS.md` D5).
