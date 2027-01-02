# Owner-Confirmed Product Decisions

This document records decisions supplied directly by the project owner. Treat them as requirements unless the owner explicitly changes them. Implementation agents must not silently replace these choices with generic defaults.

**Last confirmed:** 30 December 2026

> **Reconciliation note (2 January 2027):** This file preserves the owner's original confirmed requirements as historical record. The shipped implementation resolves two later ambiguities: §"Product interpretation of 'login by searching your name'" supersedes the email/password flow in §"Student account and name association" (see `DECISIONS.md` D1, D3, D4), and the descriptive statistics currently rendered on the linked-name dashboard conflict with §"Explicit exclusions" and remain an **open owner decision / release blocker** (see `DECISIONS.md` D6 and `RELEASE_CHECKLIST.md`). Do not treat historical email/password or absolute "no statistics" wording as the current implementation.

## Product and source

- Product: an independent ISIMM grade-results discovery platform, not the ISIMM Exam paper archive.
- Sole source: the supplied public Google Drive folder with ID `11cky-THcM5WZzZ633otzWXkag0-LZRqj`.
- Programme coverage: Preparatory Cycle, Licence, Engineering Cycle and Master.
- No additional folders, manual upload pipeline, spreadsheets, LMS or other sources in the initial scope.
- The owner confirms that grade sheets in this Drive collection follow the same logical table format. Use one primary deterministic parser profile, `ISIMM_STANDARD_GRADE_SHEET_V1`, with structural validation and quarantine for exceptions.

## Platform and delivery

- Frontend/application: Next.js App Router + TypeScript.
- Database and account authentication: Supabase PostgreSQL + Supabase Auth.
- Hosting: Vercel.
- Vercel Hobby is the requested zero-cost target, but it is not approved for real student data until the current Hobby terms (including content/Model Training and third-party-use clauses) are clarified in writing; see `VERCEL_HOBBY_TERMS_CHECK.md`.
- Budget: target zero recurring spend and use free plans initially. Do not claim unlimited, always-on or production-SLA service. Re-check plan quotas and provider terms before launch.
- Keep the architecture compatible with Supabase Postgres migrations and Vercel deployment. Do not implement the previous SQLite/D1 schema as the production database.

## Student account and name association

- There is no ISIMM student verification step in the requested MVP.
- During account onboarding, a student searches the names extracted from the PDFs and selects the candidate/name group they say is theirs.
- The selected name is linked to the Supabase Auth account as `self_claimed_unverified`.
- This is not identity proof. Any authenticated user can select another student's name; multiple accounts may select the same candidate. Never implement first-claim-wins.
- Authentication and student identity are separate: Supabase Auth controls account sign-in; the name search is the onboarding/profile-association step. Returning users sign in to their account and do not need to search their name on every login.
- The owner prefers a low-friction flow. Supabase email confirmation may be disabled only with an explicit warning that the submitted email address is not verified and recovery may be unreliable if the address is mistyped or inaccessible.
- Do not use name-only authentication. Names are not unique or secret.
- The name-search corpus comes from all `Nom` and `Prénom` values in the PDFs. Suggestions must not expose grades, CIN or matricule.

## People and languages

- One administrator only: the project owner.
- Everyone else is a student account; no multi-admin or role-management interface is needed in v1.
- Interface languages: English and French.

## Experience

- Professional, polished, elegant visual direction.
- Both light and dark themes.
- In-app notifications and opt-in browser push notifications.
- Responsive and mobile-first; provide an installable PWA where browser support permits.

## Explicit exclusions

Do not implement any academic calculations or academic judgments in the initial product:

- no coefficients, weighted marks, module/semester/year averages;
- no credits, validation, pass/fail, eligibility or progression decisions;
- no grade rankings, percentiles or class statistics;
- no required-mark calculators, what-if scenarios or predictions.

The owner says coefficients and grading rules vary by academic year and the current-year rules are not clear. Display source marks and source notations only.

## Required technical and trust constraints

- Search results should be based on names found in the grade PDFs, but account claims must be labelled unverified.
- Keep candidate search authenticated, bounded, rate-limited and limited to names plus minimal disambiguating context.
- Preserve raw mark notations including `ABS`, blank and dash. Never convert them to zero.
- Keep source document, version, page and row provenance for every extracted record.
- Do not extract or persist CIN. Do not use matricule as the account identity key.
- The same-name claim model does not provide private identity assurance. Explain this clearly in the onboarding and product privacy notice.
- Supabase/Vercel region selection and any real-data launch remain subject to the Tunisian privacy/international-transfer and source-permission gates in `SECURITY_PRIVACY_TUNISIA.md`.

## Product interpretation of “login by searching your name”

Implement as:

1. Enter a name from the archive to start an anonymous Supabase Auth session; this does not verify identity.
2. After signup, search extracted PDF names.
3. Select a candidate group and explicitly acknowledge that the association is self-claimed and unverified.
4. Persist the claim against the Supabase Auth user ID.
5. In the same browser, continue with the existing anonymous session. A new browser or cleared auth cookies starts a new session; the name cannot recover the prior one.

If the owner later explicitly wants a different sign-in mechanism, record it as a new decision and review Supabase Auth limitations before changing the design.
