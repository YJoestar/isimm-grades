# Supabase + Vercel Implementation Decision

**Decision status:** Owner-selected stack; implementation target locked  
**Research checked:** 30 December 2026  
**Product:** ISIMM Grades

## 1. Locked stack

Use the following stack unless a concrete blocker is discovered:

| Layer | Decision | Responsibility |
|---|---|---|
| Web application | Next.js App Router + TypeScript | Bilingual responsive web application and server routes |
| Hosting | Vercel Hobby initially | Next.js deployment, static delivery and server functions |
| Database | Supabase PostgreSQL | Documents, extracted records, taxonomy, profile links, notifications and audit metadata |
| Authentication | Supabase Auth | Anonymous sessions started only after explicit candidate selection; no email/password student flow or institutional verification |
| Server-side Supabase integration | `@supabase/ssr` + `@supabase/supabase-js` | Cookie-backed SSR sessions and server-only administrative/ingestion operations |
| PDF processing | Python worker | Deterministic extraction using the single confirmed grade-sheet template |
| Source | One Google Drive root folder | Original PDFs remain the source of truth |
| Repository automation | GitHub Actions, manual + scheduled | Run the Python Drive sync/extraction job within free-tier quotas |

Do not substitute Cloudflare D1, SQLite/D1, Firebase, MongoDB or a second database as the production data store. The old SQLite file in `database/0001_schema.sql` is a legacy reference only; do not apply it to Supabase.

## 2. Supabase project region

**Linked project (2 January 2027):** `etqhlnkvhyafyrlmroez`, region **`eu-west-1`** (Ireland), not the earlier Paris (`eu-west-3`) recommendation. All three local migrations are applied remotely: `20261230000001_foundation.sql`, `20261230000002_import_tracking.sql`, and `20261231195115_name_only_session_claims_grants.sql` (grant repair and hardened RPCs). `supabase/.temp/` is gitignored local CLI link metadata.

Paris (`eu-west-3`) and Frankfurt (`eu-central-1`) remain historical region options in Supabase's regional list; the earlier Paris recommendation is superseded by the live project region above.

Important:

- Choose the region carefully. Supabase documents that a project's region cannot be changed in place; moving later requires creating a new project and migrating it.
- Supabase says the primary Postgres database, Auth service and Storage origin are hosted in the selected region. Other processing paths, backups, logs, edge functions, CDN caches and subprocessors still need to be examined against the current DPA and data-residency documentation.
- Paris is an EU region, but storing Tunisian student personal data there is still a cross-border processing/transfer question. A region selector is not legal authorization.
- The linked project already contains real candidate names and a live name-search/claim flow; authorization, Tunisian data-protection/international-transfer and Vercel Hobby terms remain unresolved release gates. See `SECURITY_PRIVACY_TUNISIA.md` and `DECISIONS.md` D5/D9.

Sources:

- https://supabase.com/docs/guides/platform/regions
- https://supabase.com/regions
- https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq

## 3. Vercel function region

Keep the Vercel server functions close to the linked Supabase region (`eu-west-1`). The earlier Paris (`cdg1`) example below was written for the superseded Paris recommendation; no `vercel.json` region is committed in this repository, so confirm and verify the actual deployed function region under the active Vercel plan. Vercel Hobby supports one function region; do not configure multi-region behavior that requires a paid plan.

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "regions": ["cdg1"]
}
```

Static assets are served through Vercel's global network. Do not assume that static asset distribution, CDN caching or request routing means personal data is stored only in `eu-west-1`. Dynamic private routes must use `Cache-Control: private, no-store` and must not be statically generated or shared-cache populated; in this codebase session refresh and no-store headers are set in `src/proxy.ts` (Next.js 16).

Sources:

- https://vercel.com/docs/regions
- https://vercel.com/docs/functions/configuring-functions/region
- https://vercel.com/docs/functions/configuring-functions

## 4. Next.js + Supabase Auth integration

Use the current official Supabase SSR approach for Next.js:

- `@supabase/supabase-js` for the base client.
- `@supabase/ssr` for browser/server clients and cookie-backed sessions.
- PKCE flow for SSR.
- Separate browser client and server client modules.
- Use `supabase.auth.getUser()` on the server when authorization depends on the authenticated user; do not trust a user ID supplied by the browser or treat an unvalidated cookie payload as authorization.
- Refresh/forward cookies in `src/proxy.ts` (Next.js 16 proxy convention) and set `Cache-Control: private, no-store` there; `next.config.ts` sets `allowedDevOrigins: ['127.0.0.1']` so local dev/Playwright clients can load bundles. Re-check package versions and migration notes before coding because the SSR package may introduce breaking changes.

Do not use client-side local storage alone as the source of truth for authenticated identity.

Sources:

- https://supabase.com/docs/guides/auth/server-side
- https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs
- https://supabase.com/docs/guides/auth/choosing-a-server-package

## 5. Auth configuration chosen for this product

The shipped access model uses anonymous Supabase sessions started only after the visitor explicitly selects an available name candidate from bounded suggestions (`src/app/auth/actions.ts`):

- **No ISIMM email check, student-card check, matricule verification or administrator approval is required to claim a name.**
- The server validates the candidate, calls `signInAnonymously()` (reusing an existing session if present) and calls `select_name_candidate(uuid)` to store one `self_claimed_unverified` claim. Candidate IDs are any 8-4-4-4-12 hex PostgreSQL `uuid` (hash-derived IDs included).
- Anyone who knows a listed name can select it and start a session. This does not prove that the visitor is the student named in a grade sheet.
- One active selection per Auth user; selecting a new candidate revokes the previous, and the user can clear the selection.
- The anonymous session is retained by that browser's auth cookies. There is no email/password recovery or cross-device login by name; `/sign-up` redirects to `/sign-in`.
- Keep the impersonation and session-loss warning visible. Do not describe the name as a credential that verifies identity.

No email address or password is collected by this flow.

Source: https://supabase.com/docs/guides/auth/general-configuration

## 6. Supabase security rules

- Enable RLS on every table exposed through the Supabase Data API.
- Deny access by default, then add explicit policies.
- Users can read/update only their own application profile and read only their own name-claim rows; direct client writes to `profile_name_claims` are denied.
- A user sees grade rows linked to their one active selected candidate. Since name claims are unverified and multiple Auth users may select the same candidate, this is account-level isolation, **not proof of identity or confidentiality from other students**.
- `/api/names/search` is a **public** server endpoint (no existing Supabase session), with min 3 / max 80 chars, max 15 results, 10 req/min per IP in-memory rate limit and allowlisted DTOs (`id`, `displayName`, `programmeFamilyId`, `programmeLabelEn`, `programmeLabelFr`, `levelLabel`, `cohortContext`, `groupContext`); never return `normalized_full_name`, `source_row_count`, marks, CIN or matricule. Never grant clients unrestricted `SELECT` on the full candidate or grade tables.
- Migration `20261231195115_name_only_session_claims_grants.sql` revoked all `anon`/`authenticated` table grants from migration 1 and restored only minimal grants (reference labels and owner-scoped profile/claim/notification/preference/push/issue-report tables). Do not reapply migration 1 grants.
- Use a server-only Supabase secret/service-role key for ingestion and narrowly scoped privileged server work. Never prefix it with `NEXT_PUBLIC_`, never place it in browser code, and never return it from an API.
- Never authorize roles using `user_metadata`; users can edit it. Admin access requires a **permanent** Supabase Auth user pinned in `ADMIN_USER_ID` (or server-managed `app_metadata` role); anonymous sessions are always denied and there is no admin sign-in UI.
- Avoid convenience `SECURITY DEFINER` functions. The three reviewed exceptions are `select_name_candidate(uuid)`, `clear_name_candidate_selection()` and `get_my_selected_candidate()`: they enforce single-active-selection and private candidate reads with `set search_path = ''`, fully qualified names, revoked `public`/`anon` execute, execute granted only to `authenticated`, and `auth.uid()`-derived identity with no `user_id` parameter.
- Add RLS tests for a user's own profile, a different user's profile, own name claims, another user's claims, and access through selected candidate links.

Sources:

- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/auth/managing-user-data

## 7. Free-tier reality checked on 30 December 2026

### Supabase Free

The current public pricing/FAQ documentation lists, among other allowances:

- 500 MB database size per project;
- 5 GB egress;
- 1 GB file storage;
- 50,000 monthly active users;
- two active free projects;
- free projects can pause after one week of low activity;
- no automatic backups on Free.

For Supabase's hosted built-in email service, current testing documentation says it is intended for trying Auth, has strict recipient/rate limitations, and is not a production mailing service. **Superseded history:** earlier email/password planning considered `Confirm Email = OFF`; the shipped app has no email/password sign-up or password recovery, so no email delivery path is needed for student sessions. Do not promise cross-device or name-based account recovery.

### Vercel Hobby

Vercel's current Hobby plan is free and has monthly usage quotas. The current docs include function invocation, transfer and CPU/memory limits; quota exhaustion may pause or restrict service until limits reset. Hobby is contractually limited to personal or non-commercial use. Confirm that this independent non-commercial student project qualifies before deployment; an institutional/commercial adoption may require a different plan.

No custom-domain, always-on, unlimited-compute or production SLA promise is included in this zero-cost decision.

**Additional Vercel Hobby blocker (unresolved):** The current Vercel Terms (last updated 19 October 2026) include a Hobby personal/non-commercial restriction, a clause allowing Model Training use of `Your Content` on Hobby, and a restriction on using the service for the benefit of a third party. Because ISIMM Grades serves classmates and may handle personal student data, do not assume this deployment qualifies or that runtime records are outside those terms. Get written clarification from Vercel or qualified counsel. The linked project already serves real candidate names, so this is an active release gate rather than a guarantee that production has only synthetic data. See `VERCEL_HOBBY_TERMS_CHECK.md`.

Sources:

- https://supabase.com/pricing
- https://supabase.com/kb/faqs/platform/free-project-pausing
- https://supabase.com/docs/guides/auth/testing-auth-flows
- https://vercel.com/docs/plans/hobby
- https://vercel.com/legal/terms

## 8. Processing architecture

Do not run the full PDF parser in a Vercel request handler.

Use this division:

1. **Next.js/Vercel:** user interface, Supabase Auth session handling, server routes, name search endpoint, profile claims, archive queries and notifications.
2. **Python sync worker:** recursively list the one Drive folder, download permitted PDFs, apply the standard parser, validate rows, and produce a dry-run/import batch.
3. **Protected ingestion:** the worker writes approved batches to Supabase using a server-only credential. Never expose the credential in frontend configuration or workflow logs.
4. **Admin review:** the single admin approves failed/ambiguous records and metadata before they appear in student views.

GitHub Actions may be used for a scheduled/manual Python job only if its current free-tier terms and secret handling are suitable. Keep a manual trigger. Scheduled workflows can be delayed; expose the actual last successful sync time.

For a fully free deployment, avoid storing PDFs in Supabase Storage: keep original PDFs in Google Drive and store document metadata, parsed rows and source links only. Temporary worker copies must be deleted after ingestion according to the retention policy.

## 9. Environment variables

Use the exact current Supabase key names shown in the project's Connect/API settings. Expected variables:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=                 # server only; never NEXT_PUBLIC_
ADMIN_USER_ID=                       # immutable Supabase Auth UUID
DRIVE_ROOT_FOLDER_ID=11cky-THcM5WZzZ633otzWXkag0-LZRqj
GOOGLE_DRIVE_API_KEY=
DRIVE_RESOURCE_KEYS_JSON={}
INGESTION_SHARED_SECRET=             # if worker pushes approved batches to API
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=                   # server only
VAPID_SUBJECT=mailto:admin@example.invalid
NAME_CLAIM_ENABLED=false             # INERT for live /api/names/search and /api/names/claim
PDF_ROW_EXTRACTION_ENABLED=false     # INERT for live name search/claim flows
BROWSER_PUSH_ENABLED=false           # push not implemented
```

If the Supabase project still uses legacy `service_role` rather than a new secret key, treat it identically as a privileged server-only secret. Verify exact names in Supabase Dashboard; do not invent values. `NAME_CLAIM_ENABLED` and `PDF_ROW_EXTRACTION_ENABLED` are not an effective runtime safety gate for live name search/claims; `PUBLIC_ARCHIVE_ENABLED` gates archive routes and `ADMIN_SYNC_ENABLED` gates admin import (bypassed in `NEXT_PUBLIC_VERCEL_ENV=development`).

## 10. Deployment sequence

1. **Current state:** linked Supabase project `etqhlnkvhyafyrlmroez` in `eu-west-1` with all three migrations applied (`20261230000001_foundation.sql`, `20261230000002_import_tracking.sql`, `20261231195115_name_only_session_claims_grants.sql`); real candidate names and the name-search/claim flow are already live. Region changes require a new project, and the region decision does not replace the legal/data-transfer gate.
2. Apply schema only through versioned Supabase/Postgres migrations; do not apply the legacy SQLite/D1 SQL file or reapply migration 1 grants.
3. Keep RLS enabled and verify the minimal grant baseline (`scripts/verify-rls.mjs`).
4. Configure Anonymous Auth and allowed redirect URLs for local, preview and production environments.
5. Connect the Git repository to Vercel with the Next.js framework preset.
6. Set environment variables separately for Development, Preview and Production; remember the claim/extraction flags do not gate live name search/claims.
7. Verify the deployed Vercel function region matches the Supabase region (`eu-west-1`).
8. Verify actual function region, no-store headers from `src/proxy.ts`, RLS tests and anonymous Supabase Auth flows.
9. Resolve real-data authorization, Tunisian privacy/international-transfer review and Vercel Hobby terms **before** continued processing of real student names/marks; otherwise restrict or withdraw the live real-name flow (synthetic data or archive-only release).
10. Set up encrypted manual database backups and test restore; Supabase Free does not include automatic backups.
11. Monitor monthly quotas and free-project inactivity pausing.

## 11. Go-live blockers

The stack choice does not waive:

- confirmation that permission covers extraction, indexing, name search and display of identifiable student marks;
- applicable Tunisian data-protection and international-transfer requirements;
- a clear user notice that name claims are self-selected and unverified, including the impersonation risk;
- review of Vercel Hobby non-commercial, Model Training and third-party-benefit terms;
- owner confirmation on descriptive statistics / `>= 10` threshold counts (`DECISIONS.md` D6);
- real backup/restore and session-loss / permanent-admin sign-in verification.

These gates remain unresolved while the linked project already serves real candidate names. If they are not cleared, restrict or withdraw the live real-name flow rather than treating the inert feature flags as a production safeguard.
