# Security, Privacy and Tunisia Data-Protection Gate

**Engineering guidance, not legal advice.** The owner has confirmed permission to use the Drive folder and has chosen Supabase + Vercel. Obtain confirmation from the institution and qualified Tunisian privacy counsel/INPDP before production processing of identifiable student names and marks.

## 1. Processing scope

The product will extract names and marks from public Drive grade sheets, index them, make names searchable during account onboarding, and show records associated with a self-selected name claim.

Public access to a source folder does not automatically resolve the separate questions of extraction, indexing, matching, storing, searching, disclosing and international processing. Document the exact scope of the owner's permission and the responsible data controller before launch.

## 2. Identity-risk model

The owner explicitly does not want student identity verification. The selected model is:

- visitor searches a name and explicitly selects one available candidate; the server then starts (or reuses) a Supabase anonymous Auth session;
- anyone who knows a listed name can start a session by selecting it;
- one active `self_claimed_unverified` claim per Auth user, written through hardened `SECURITY DEFINER` RPCs keyed on `auth.uid()`;
- no email/password sign-up (`/sign-up` redirects to `/sign-in`), institutional email check, ID card, matricule proof or admin verification.

This creates an inherent risk: any account holder can select another student's name. Authentication proves control of the account, not ownership of the student identity. RLS protects account records from unrelated sessions but cannot make the name claim genuine. Publish an adjacent, clear warning and do not describe the profile as verified or private.

If confidential student-only access is a hard requirement, the no-verification decision must change. There is no technical workaround that proves identity from a publicly visible name alone.

## 3. Tunisian legal baseline and international transfers

Organic Law No. 2004-63 is the legal baseline reflected in the research sources included with this pack. Relevant topics include personal-data definitions, processing purpose, proportionality, accuracy, prior declaration/authorization, confidentiality, consent/disclosure and transfers abroad. A proposed replacement bill must not be treated as enacted unless current official sources confirm enactment.

Supabase and Vercel process/store data outside Tunisia under the linked project's `eu-west-1` region and Vercel's network. An earlier Paris (`eu-west-3` / `cdg1`) recommendation was superseded by the live project; region choice is not legal authorization. Review:

- whether the project owner or institution is the controller;
- whether permission covers name/grade extraction, indexing and self-claim search;
- whether prior declaration/authorization/consent is required;
- whether transfer to Supabase `eu-west-1`, Vercel, GitHub Actions and their subprocessors is permitted;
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
- Do not expose source names, marks or candidate lists through unrestricted tables; `/api/names/search` returns allowlisted DTOs only and never `normalized_full_name`, `source_row_count`, marks, CIN or matricule.
- Never include names/marks in logs, analytics, session replay, URLs or push payloads.
- Keep only necessary candidate context for disambiguation.
- Descriptive statistics on the account dashboard derive only from numeric `grade_raw_text` of the selected candidate; `>= 10` / `< 10` threshold counts conflict with the owner's "no pass/fail" exclusion and remain an open decision / release blocker (`DECISIONS.md` D6).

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

These gates are **unresolved** while the linked project (`etqhlnkvhyafyrlmroez`, `eu-west-1`) already contains real candidate names and a live name-search/claim flow. `NAME_CLAIM_ENABLED` and `PDF_ROW_EXTRACTION_ENABLED` are inert for `/api/names/search` and `/api/names/claim` and must not be cited as protection against real student data (`DECISIONS.md` D5). If the gates are not cleared, restrict or withdraw the live real-name flow, or use synthetic data / an archive-only release.

## 6. Supabase security

- RLS on every exposed table; migration `20261231195115_name_only_session_claims_grants.sql` revoked all `anon`/`authenticated` table grants from migration 1 and restored only minimal grants. Do not reapply migration 1 grants.
- No client `SELECT` grants on grade rows, candidate source rows or document tables.
- Profile rows restricted to `auth.uid()`; users may `SELECT` only their own claim rows, with direct writes denied and one active selection per Auth user. The three reviewed `SECURITY DEFINER` exceptions (`select_name_candidate(uuid)`, `clear_name_candidate_selection()`, `get_my_selected_candidate()`) use `set search_path = ''`, fully qualified names, revoked `public`/`anon` execute and `auth.uid()`-derived identity only.
- Name search via the public, bounded `/api/names/search` endpoint (min 3, max 80 chars, max 15 results, 10 req/min per IP in-memory rate limit, allowlisted DTOs). No existing Supabase session is required.
- Supabase secret/service-role key server-only.
- Admin requires a permanent Supabase Auth user pinned in `ADMIN_USER_ID` (or server-controlled `app_metadata` role); anonymous sessions are denied, there is no admin sign-in UI, and mutable `user_metadata` is never trusted.
- Rate-limit name search (10 req/min per IP, in-memory best-effort), name sign-in (10/min) and name claim (5/min); the shared per-IP limiter remains an open hardening item.
- Validate every authenticated server route with Supabase Auth server API.
- No ID or name in URL/query string where it can leak through logs/referrers; `Referrer-Policy: no-referrer` on sign-in, name-select and name API routes.
- `Cache-Control: private, no-store` and `X-Robots-Tag: noindex, nofollow` for personal routes, applied in `src/proxy.ts` (Next.js 16); `next.config.ts` sets `allowedDevOrigins: ['127.0.0.1']`.
- No service-worker (not implemented) or CDN caching of personal results.
- No student password or email/password login exists, so password requirements and auth-email rate limits do not apply to the student flow; enforce Auth attack-protection/rate-limit configuration for anonymous sessions instead.

Official Supabase references:

- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/auth/managing-user-data
- https://supabase.com/docs/guides/auth/general-configuration

## 7. Account security trade-off

Name-only access is impersonable and has no name-based or cross-device session recovery. Do not describe the session as proof of identity or ownership of student records. Any browser can select the same known candidate name; selecting a new candidate revokes that Auth user's previous active selection.

**Superseded history:** earlier email/password planning considered `Confirm Email = OFF`, which would implicitly mark submitted email addresses as confirmed and could break recovery for mistyped/inaccessible addresses. That flow is not implemented (`/sign-up` redirects to `/sign-in`), and no email-confirmation setting makes a name claim trustworthy or verifies ISIMM enrollment.

## 8. Incident response

1. Restrict or disable name claiming and personal-record routes at the route/Supabase layer; `NAME_CLAIM_ENABLED` and `PDF_ROW_EXTRACTION_ENABLED` do **not** gate the live name search/claim flow.
2. Disable browser push if subscription leakage is suspected.
3. Revoke affected sessions and rotate relevant secrets.
4. Restrict exposed routes and preserve necessary non-sensitive audit metadata.
5. Assess exposure and follow applicable notification obligations.
6. Remove/fix bad identity candidate mappings and document affected source versions.
7. Re-enable only after security/privacy review and regression tests.


## Vercel Hobby terms gate

Complete `VERCEL_HOBBY_TERMS_CHECK.md` to resolve the unresolved release gate on real student names/marks via Vercel. The current Vercel Hobby Terms (last updated 19 October 2026) contain personal/non-commercial use limits, a Model Training clause for `Your Content`, and a third-party-benefit restriction. Their application to this student-facing service and its runtime data flows must be clarified in writing. The linked project already serves real candidate names, so this gate is open and must not be treated as confirming a synthetic-data-only production state.

Official source: https://vercel.com/legal/terms
