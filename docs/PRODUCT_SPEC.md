# Product Requirements Document (PRD)

**Product:** M-ARK — ISIMM Results (provisional working brand; internal project label: ISIMM Grades)  
**Status:** Owner decisions incorporated; implementation pending  
**Date:** 30 December 2026  
**Owner:** Single project administrator

## 1. Product statement

## Brand identity

The leading public-facing name is **M-ARK**, paired with the descriptor **ISIMM Results**. The name is provisional and must not be treated as legally cleared or institutionally endorsed. If name clearance fails, use the neutral descriptor `ISIMM Results` until the owner approves an alternative. Follow `BRAND_RESEARCH.md`, `NAME_SHORTLIST.md`, `VISUAL_IDENTITY.md` and `PHOTO_REFERENCE_BOARD.md`.

M-ARK (provisional working name) makes published ISIMM grade-sheet PDFs easier to search, inspect and follow. Students create a Supabase account, search for the name printed in the grade sheets, and self-link a matching candidate to their account. The name association is not verified by ISIMM.

It is an independent student-built platform, not an official university information system. Google Drive PDFs remain the source of truth.

## 2. Locked owner decisions

- Stack: Next.js + TypeScript, Supabase PostgreSQL/Auth and Vercel.
- Hosting budget: zero cost at launch; free-tier limits and legal/data-location constraints must be explicit.
- Source: one Google Drive root folder only (`11cky-THcM5WZzZ633otzWXkag0-LZRqj`).
- Coverage: Preparatory Cycle, Licence, Engineering Cycle and Master.
- PDFs: owner confirms a consistent logical grade-sheet table format; one primary parser profile with validation and exception handling.
- Accounts: students create accounts through Supabase Auth; during onboarding they search their name from the names extracted from PDFs and link the chosen candidate.
- Student identity verification: none. The name link is a self-claim, not proof of student identity.
- Admin: one administrator.
- Languages: English and French.
- Notifications: in-app and opt-in browser push.
- Theme: professional light/dark.
- No calculations of any kind.

## 3. Roles and jobs

### Student account holder

- Create account and sign in.
- Search first/family/full name found in indexed grade sheets.
- Select one or more name candidates with academic context.
- See source records associated with selected candidates.
- Browse the archive independently of the personal dashboard.
- Follow programme/level/subject categories.
- Receive in-app and optional browser push notifications.
- Report extraction, source or association issues.
- Revoke name claims and manage account preferences.

### Administrator (one)

- Manage one Drive source configuration.
- Trigger and monitor synchronization.
- Review/approve PDF extraction and ambiguous candidate grouping.
- Curate subject/programme/level aliases based on source evidence.
- Review issue reports and incorrect associations.
- Manage notification events and user/account abuse reports.
- Maintain the sole admin identity and audit changes.

## 4. Scope for v1

1. Supabase Auth account creation and login.
2. Name search based on all names extracted from the one Drive root.
3. Candidate disambiguation using minimal programme/level/cohort/group context.
4. Explicit, unverified self-claim linking a candidate to an account.
5. Account-scoped display of records linked to selected candidate(s).
6. One standard grade-sheet PDF parser profile with validation/review.
7. Document archive, search and filters.
8. Source document links, page/row provenance and version history.
9. Results Radar for added/updated/removed/inaccessible documents.
10. In-app notifications and opt-in browser push.
11. One protected admin console.
12. English/French interface, light/dark themes and PWA.
13. One Google Drive source only.

## 5. Explicit exclusions

- ISIMM identity verification or student-card verification.
- Student email-domain restrictions.
- Search by CIN or matricule to identify an account.
- Any academic calculation, including coefficients, averages, credits, pass/fail, rankings, percentiles, target marks, what-if simulations, predictions or class statistics.
- Grade editing or official correction.
- Other folders, uploads, CSV/Excel sources, LMS or ERP integrations.
- AI interpretation or prediction of marks.
- Public named leaderboards.

## 6. Core journeys

### Journey A: create account and link name

1. Enter a name from the grade archive to start an anonymous Supabase session.
2. Search name in the corpus derived from all grade PDFs.
3. Review candidate context (programme/level/cohort/group only where available).
4. Select a candidate.
5. Read and accept the self-claim notice; no student identity verification is performed.
6. View records linked to the selected candidate.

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

- Authenticated-only search endpoint.
- Search by full or partial given/family/full name; accent- and case-insensitive.
- Require at least three characters and bounded input length.
- Return at most 10–20 candidate groups.
- Display only name and minimum context; never show grades, CIN or matricule in suggestions.
- Distinct same-name contexts remain distinct.
- No fuzzy auto-linking of source rows.
- Each profile claim is labelled `self_claimed_unverified`.
- Multiple users may select the same name candidate; no first-claim-wins.
- A user may add or revoke candidate links.
- Clear UI notice that selection is not verified by ISIMM and another person can choose the same name.

### Personal records

- Show rows linked to the selected candidate(s), grouped by source academic context.
- Preserve exact raw grade notation and `ABS`/blank/dash distinctions.
- Show original file, version, page and row source references.
- Never claim official transcript, complete history or verified identity.
- No calculations or aggregates.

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

### Notifications

- In-app feed for document events.
- Per-account follow preferences.
- Optional browser push, explicit opt-in.
- Generic copy only; no name, grade, matricule or individual result in push payload.
- Unsubscribe and expired endpoint cleanup.

### Admin

- One admin only; server-verified identity.
- Sync operations, dry-run, parser review, candidate ambiguity review, issue reports, notifications and audit trail.
- No client-set admin role.

## 8. Non-functional requirements

- Mobile-first and responsive at 320, 375, 768 and 1440 px.
- WCAG 2.2 AA target.
- English and French coverage.
- Light/dark theme.
- Server-only Supabase secret key and Drive key.
- Supabase RLS on all exposed tables.
- No broad `SELECT` on names/grade records.
- Personal routes use `Cache-Control: private, no-store` and are not service-worker cached.
- No personal data in URLs, analytics, session replay or logs.
- Free-tier compatible where possible; graceful behavior on pause/quota exhaustion.
- Source provenance on every grade row.
- No production records in fixtures, screenshots, Git or preview deployments.

## 9. Important product truth

The account is authenticated, but the student-name claim is not verified. A user can claim another person's name unless an identity-verification step is introduced. The platform must never imply otherwise. This risk requires explicit owner acceptance and legal review before real-grade production launch.
