# Security, Privacy and Tunisia Data-Protection Gate

**Engineering guidance, not legal advice.** The owner has confirmed permission to use the Drive folder and has chosen Supabase + Vercel. Obtain confirmation from the institution and qualified Tunisian privacy counsel/INPDP before production processing of identifiable student names and marks.

## 1. Processing scope

The product will extract names and marks from public Drive grade sheets, index them, make names searchable during account onboarding, and show records associated with a self-selected name claim.

Public access to a source folder does not automatically resolve the separate questions of extraction, indexing, matching, storing, searching, disclosing and international processing. Document the exact scope of the owner's permission and the responsible data controller before launch.

## 2. Identity-risk model

The owner explicitly does not want student identity verification. The selected model is:

- Supabase anonymous Auth session started by entering a name;
- anyone who knows a listed name can start a session using it;
- user selects one name candidate;
- account gets an unverified self-claim link;
- no institutional email check, ID card, matricule proof or admin verification.

This creates an inherent risk: any account holder can select another student's name. Authentication proves control of the account, not ownership of the student identity. RLS protects account records from unrelated sessions but cannot make the name claim genuine. Publish an adjacent, clear warning and do not describe the profile as verified or private.

If confidential student-only access is a hard requirement, the no-verification decision must change. There is no technical workaround that proves identity from a publicly visible name alone.

## 3. Tunisian legal baseline and international transfers

Organic Law No. 2004-63 is the legal baseline reflected in the research sources included with this pack. Relevant topics include personal-data definitions, processing purpose, proportionality, accuracy, prior declaration/authorization, confidentiality, consent/disclosure and transfers abroad. A proposed replacement bill must not be treated as enacted unless current official sources confirm enactment.

Supabase and Vercel process/store data outside Tunisia under the selected European region/network. Supabase offers a specific Paris region (`eu-west-3`) and Vercel a Paris Function region (`cdg1`), but region choice is not legal authorization. Review:

- whether the project owner or institution is the controller;
- whether permission covers name/grade extraction, indexing and self-claim search;
- whether prior declaration/authorization/consent is required;
- whether transfer to Supabase Paris, Vercel, GitHub Actions and their subprocessors is permitted;
- where backups, logs, auth events, edge processing and push endpoints are handled;
- retention, correction, objection, deletion and takedown processes.

Sources:

- Official JORT text — Organic Law No. 2004-63: https://www.cnudst.rnrt.tn/jortsrc/2004/2004f/Jo0602004.pdf
- Tunisian Assembly — proposed Bill No. 095/2025: https://www.arp.tn/loi/project/4237 (verify current status; do not treat a proposal as enacted)
- https://www.inpdp.tn/
- https://supabase.com/docs/guides/platform/regions
- https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq
- https://vercel.com/docs/regions

## 4. Data minimization

- Never extract/store CIN.
- Extract first/family names only because the owner wants name-search onboarding; store only the necessary source and normalized name fields.
- Do not persist matricule as an account identity key; default is not to store it.
- Do not collect student ID scans, phone numbers or institutional email proof.
- Do not store PDFs in the application database/storage; keep source links and temporary processing copies only.
- Do not expose source names, marks or candidate lists through unrestricted tables.
- Never include names/marks in logs, analytics, session replay, URLs or push payloads.
- Keep only necessary candidate context for disambiguation.

## 5. Release gates

Before real student names/marks are processed into production Supabase:

- written permission scope covers automated extraction, database indexing, account-linked display and public/student search;
- data-controller responsibilities identified;
- Tunisian processing declaration/authorization/consent questions resolved;
- international transfer/region analysis approved;
- Supabase DPA/subprocessor and Vercel terms reviewed;
- name claim warning displayed before confirmation;
- owner accepts that claims are unverified and another user can select the same name;
- RLS and server endpoint tests pass;
- admin identity is pinned securely;
- data retention, correction and takedown process published;
- privacy notice in English and French is reviewed.

If these are unresolved, use synthetic data or an archive-only release. Keep `NAME_CLAIM_ENABLED=false` and `PDF_ROW_EXTRACTION_ENABLED=false`.

## 6. Supabase security

- RLS on every exposed table.
- No direct unrestricted `SELECT` on grade rows or name candidates.
- Profile and claim rows restricted to `auth.uid()`.
- Candidate search via authenticated, bounded server endpoint.
- Supabase secret/service-role key server-only.
- Never use mutable `user_metadata` to grant admin role; use server-controlled `app_metadata` or protected admin mapping.
- Rate-limit signup, name search and report endpoints.
- Validate every server session with Supabase Auth server API.
- No ID or name in URL/query string where it can leak through logs/referrers.
- `Cache-Control: private, no-store` for personal routes.
- No service-worker or CDN caching of personal results.
- Strong password requirements and Auth attack-protection/rate-limit configuration.

Official Supabase references:

- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/auth/managing-user-data
- https://supabase.com/docs/guides/auth/general-configuration

## 7. Account security trade-off

Name-only access is impersonable and has no name-based session recovery. Do not describe the session as proof of identity or ownership of student records.

If `Confirm Email` is disabled to make free/low-friction signup possible, Supabase will implicitly mark submitted email addresses as confirmed. Users can register an address they do not own, and account recovery may fail for mistyped/inaccessible addresses. State this honestly in the UI. Email confirmation can be enabled later, but it does not verify ISIMM enrollment.

## 8. Incident response

1. Disable name claiming and personal-record routes with server-side feature flags.
2. Disable browser push if subscription leakage is suspected.
3. Revoke affected sessions and rotate relevant secrets.
4. Restrict exposed routes and preserve necessary non-sensitive audit metadata.
5. Assess exposure and follow applicable notification obligations.
6. Remove/fix bad identity candidate mappings and document affected source versions.
7. Re-enable only after security/privacy review and regression tests.


## Vercel Hobby terms gate

Before sending real student names or marks through Vercel, complete `VERCEL_HOBBY_TERMS_CHECK.md`. The current Vercel Hobby Terms (last updated 19 October 2026) contain personal/non-commercial use limits, a Model Training clause for `Your Content`, and a third-party-benefit restriction. Their application to this student-facing service and its runtime data flows must be clarified in writing. Until then, Vercel Hobby is for synthetic-data development/preview only.

Official source: https://vercel.com/legal/terms
