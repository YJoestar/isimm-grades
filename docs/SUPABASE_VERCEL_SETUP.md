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
| Authentication | Supabase Auth | Email/password accounts; no institutional student verification |
| Server-side Supabase integration | `@supabase/ssr` + `@supabase/supabase-js` | Cookie-backed SSR sessions and server-only administrative/ingestion operations |
| PDF processing | Python worker | Deterministic extraction using the single confirmed grade-sheet template |
| Source | One Google Drive root folder | Original PDFs remain the source of truth |
| Repository automation | GitHub Actions, manual + scheduled | Run the Python Drive sync/extraction job within free-tier quotas |

Do not substitute Cloudflare D1, SQLite/D1, Firebase, MongoDB or a second database as the production data store. The old SQLite file in `database/0001_schema.sql` is a legacy reference only; do not apply it to Supabase.

## 2. Supabase project region

Supabase currently offers specific European regions including Paris (`eu-west-3`) and Frankfurt (`eu-central-1`). For a Tunisia-facing student product, **Paris (`eu-west-3`) is the initial latency-oriented recommendation**, subject to a latency test from Tunisia and a legal/data-transfer review.

Important:

- Choose the region carefully. Supabase documents that a project's region cannot be changed in place; moving later requires creating a new project and migrating it.
- Supabase says the primary Postgres database, Auth service and Storage origin are hosted in the selected region. Other processing paths, backups, logs, edge functions, CDN caches and subprocessors still need to be examined against the current DPA and data-residency documentation.
- Paris is an EU region, but storing Tunisian student personal data there is still a cross-border processing/transfer question. A region selector is not legal authorization.
- Do not ingest real identifiable student names and grades into Supabase production until the authorization and Tunisian data-protection gate in `SECURITY_PRIVACY_TUNISIA.md` is resolved.

Sources:

- https://supabase.com/docs/guides/platform/regions
- https://supabase.com/regions
- https://supabase.com/legal/privacy-resources/data-residency-and-transfers-faq

## 3. Vercel function region

Keep the Vercel server functions close to the Supabase project region. If Supabase is created in Paris, configure Vercel Functions to run in Paris (`cdg1`). Vercel's current documentation lists Paris as `cdg1` and explains that functions should be close to the database.

Example `vercel.json`:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "regions": ["cdg1"]
}
```

Confirm that the selected region is available under the active Vercel plan and verify the actual deployed region after deployment. Vercel Hobby supports one function region; do not configure multi-region behavior that requires a paid plan.

Static assets are served through Vercel's global network. Do not assume that static asset distribution, CDN caching or request routing means personal data is stored only in Paris. Dynamic private routes must use `Cache-Control: private, no-store` and must not be statically generated or shared-cache populated.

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
- Refresh/forward cookies using the current Next.js + `@supabase/ssr` guide. Re-check package versions and migration notes before coding because the SSR package may introduce breaking changes.

Do not use client-side local storage alone as the source of truth for authenticated identity.

Sources:

- https://supabase.com/docs/guides/auth/server-side
- https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs
- https://supabase.com/docs/guides/auth/choosing-a-server-package

## 5. Auth configuration chosen for this product

Student identity verification and account authentication are separate:

- **No ISIMM email check, student-card check, matricule verification or administrator approval is required to claim a name.**
- Students create a normal Supabase Auth account using email + password.
- The product's low-friction MVP may disable Supabase's `Confirm Email` setting, so a confirmation email is not required. This means Supabase treats any submitted email as confirmed; it does not prove that the user owns the email address.
- Show a short warning that a mistyped or inaccessible email can make account recovery difficult. Users must use an email they control even though the app does not verify student status.
- A future email confirmation or Google OAuth can improve account recovery/security, but neither proves that the person is the student named in a grade sheet.

Supabase explicitly documents that disabling `Confirm Email` implicitly confirms an email address without checking ownership. This is an intentional convenience trade-off, not an identity-verification method.

Source: https://supabase.com/docs/guides/auth/general-configuration

## 6. Supabase security rules

- Enable RLS on every table exposed through the Supabase Data API.
- Deny access by default, then add explicit policies.
- Students can read/update only their own application profile and their own name-claim rows.
- A student can see grade rows linked to the name candidate(s) they selected. Since name claims are unverified, this is account-level isolation, **not proof of identity or confidentiality from other students**.
- The name-candidate search must run through a server endpoint that validates the Supabase session, rate-limits requests and returns a small result set. Never grant clients unrestricted `SELECT` on the full candidate or grade tables.
- Use a server-only Supabase secret/service-role key for ingestion and narrowly scoped privileged admin work. Never prefix it with `NEXT_PUBLIC_`, never place it in browser code, and never return it from an API.
- Never authorize roles using `user_metadata`; users can edit it. Use a server-maintained `app_metadata` claim or a protected admin mapping that only the server/service role can modify.
- One administrator only. Bootstrap the administrator from the Supabase Dashboard or a one-time server-only script, then pin their immutable Supabase Auth user UUID in server configuration or secure admin mapping.
- Do not use a `SECURITY DEFINER` function in an exposed schema for convenience. If one is truly needed, follow Supabase's hardening guidance: fixed `search_path`, fully qualified names, minimum grants and explicit review.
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

For Supabase's hosted built-in email service, current testing documentation says it is intended for trying Auth, has strict recipient/rate limitations, and is not a production mailing service. With Confirm Email disabled, no signup confirmation email is sent; password-recovery and other auth emails still require a working delivery path. Do not promise reliable account recovery without testing the configured email sender.

### Vercel Hobby

Vercel's current Hobby plan is free and has monthly usage quotas. The current docs include function invocation, transfer and CPU/memory limits; quota exhaustion may pause or restrict service until limits reset. Hobby is contractually limited to personal or non-commercial use. Confirm that this independent non-commercial student project qualifies before deployment; an institutional/commercial adoption may require a different plan.

No custom-domain, always-on, unlimited-compute or production SLA promise is included in this zero-cost decision.

**Additional Vercel Hobby blocker:** The current Vercel Terms (last updated 19 October 2026) include a Hobby personal/non-commercial restriction, a clause allowing Model Training use of `Your Content` on Hobby, and a restriction on using the service for the benefit of a third party. Because ISIMM Grades serves classmates and may handle personal student data, do not assume this deployment qualifies or that runtime records are outside those terms. Get written clarification from Vercel or qualified counsel before passing real student names/marks through Vercel. See `VERCEL_HOBBY_TERMS_CHECK.md`; synthetic data only until cleared.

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
NAME_CLAIM_ENABLED=false             # enable after data-protection gate
PDF_ROW_EXTRACTION_ENABLED=false     # enable after data-protection gate
BROWSER_PUSH_ENABLED=false           # enable after data-protection gate
```

If the Supabase project still uses legacy `service_role` rather than a new secret key, treat it identically as a privileged server-only secret. Verify exact names in Supabase Dashboard; do not invent values.

## 10. Deployment sequence

1. Create Supabase project in the selected specific region only after the data-location/legal decision. Region changes require migration to a new project.
2. Create schema through versioned Supabase/Postgres migrations; do not apply the legacy SQLite/D1 SQL file.
3. Enable RLS and test policies before exposing the Data API.
4. Configure Auth settings and allowed redirect URLs for local, preview and production environments.
5. Connect the Git repository to Vercel and select the Next.js framework preset.
6. Set environment variables separately for Development, Preview and Production.
7. Set the Vercel function region to match the Supabase region (Paris `cdg1` if Supabase Paris is selected).
8. Deploy synthetic data only first.
9. Verify actual function region, response cache headers, RLS tests and Supabase Auth flows.
10. Enable real PDF-row ingestion/name claims only after the required privacy/transfer/authorization gate.
11. Set up encrypted manual database backups and test restore; Supabase Free does not include automatic backups.
12. Monitor monthly quotas and free-project inactivity pausing.

## 11. Go-live blockers

The stack choice does not waive:

- confirmation that permission covers extraction, indexing, name search and display of identifiable student marks;
- applicable Tunisian data-protection and international-transfer requirements;
- a clear user notice that name claims are self-selected and unverified;
- review of Vercel Hobby non-commercial eligibility;
- real backup/restore and account recovery tests.

If these are unresolved, deploy only synthetic data or archive metadata allowed by the approved scope. Do not upload real grade rows to production just to prove the UI works.
