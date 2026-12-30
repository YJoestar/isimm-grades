# Free-Tier Hosting and Deployment — Supabase + Vercel

**Owner-selected stack:** Supabase + Vercel.  
**Goal:** zero recurring cost initially. Free-tier features, quotas and legal eligibility can change; re-check before launch.

## 1. Target deployment

- Next.js App Router + TypeScript on Vercel Hobby.
- Supabase PostgreSQL/Auth on a specific European region, initially Paris (`eu-west-3`) if selected after the data-transfer review.
- Vercel Functions in Paris (`cdg1`) to stay close to the database.
- Python Drive/PDF worker through GitHub Actions (manual + scheduled), not inside a Vercel request.
- Source PDFs remain in Google Drive; do not copy them into Vercel static assets or Supabase Storage.

See `SUPABASE_VERCEL_SETUP.md` for the complete configuration. See `VERCEL_HOBBY_TERMS_CHECK.md` for an additional terms blocker: current Hobby terms include content/model-training and third-party-use clauses that must be clarified before real student data is processed through Vercel.

## 2. Free-tier constraints checked 30 December 2026

### Supabase Free

Current published limits include 500 MB database per project, 5 GB egress, 1 GB file storage and 50,000 monthly active users. Free projects can pause after one week of low database activity. Free does not include automatic database backups or point-in-time recovery. The platform should expose a stale/paused state and the sole admin must maintain a tested encrypted backup procedure.

The default Supabase Auth email service is intended for testing and has severe recipient/rate limitations. The chosen low-friction signup config may disable email confirmation; do not imply that email address ownership is verified in that mode. Password recovery email delivery must be tested and must not be promised until a suitable sender is configured.

### Vercel Hobby

Current Hobby quotas include monthly limits for transfer, function invocations, CPU/memory and other resources. Exceeding limits may pause or restrict usage until reset. Hobby is limited by Vercel's terms to personal or non-commercial use. Confirm that ISIMM Grades remains within that category; an institution-managed or commercial use may require a different plan.

Sources and current limits:

- https://supabase.com/pricing
- https://supabase.com/kb/faqs/platform/free-project-pausing
- https://supabase.com/docs/guides/auth/testing-auth-flows
- https://vercel.com/docs/plans/hobby
- https://vercel.com/legal/terms

## 3. Region configuration

- Select Supabase project region deliberately; Paris `eu-west-3` is the first latency recommendation for Tunisia, not a legal-compliance determination.
- Configure Vercel `regions: ["cdg1"]` if Supabase Paris is selected.
- Verify deployed function region after deployment.
- Supabase region changes require migration to a new project.
- Review Supabase's DPA and non-region processing paths.
- Confirm Tunisian international-transfer requirements before real student names/marks are stored.

## 4. Environment variables

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
ADMIN_USER_ID=
DRIVE_ROOT_FOLDER_ID=11cky-THcM5WZzZ633otzWXkag0-LZRqj
GOOGLE_DRIVE_API_KEY=
DRIVE_RESOURCE_KEYS_JSON={}
INGESTION_SHARED_SECRET=
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:admin@example.invalid
NAME_CLAIM_ENABLED=false
PDF_ROW_EXTRACTION_ENABLED=false
BROWSER_PUSH_ENABLED=false
```

Store secrets in Vercel/GitHub secret stores. Never use `NEXT_PUBLIC_` for the Supabase secret key, Drive API key, ingestion secret or VAPID private key.

## 5. CI/CD and sync

- Connect the Git repository to Vercel.
- Pull requests run lint, typecheck, unit tests, RLS tests against a local/test Supabase project, and production build.
- Preview deployments use synthetic data only.
- Main branch deploys after checks pass.
- Drive sync/PDF processing runs separately through manual/scheduled Python workflow.
- Workflow logs/artifacts must not contain actual grade rows or student names.
- Scheduled runs can be delayed; keep manual sync and show actual sync time.

## 6. Backups and recovery

Supabase Free does not provide automatic backups. Implement:

- manual encrypted `pg_dump` or approved export on a documented schedule;
- backup access limited to the sole admin;
- no backup in Git, public GitHub Actions artifacts or unencrypted local folders;
- restore test to a separate non-production project using synthetic data first;
- documented recovery after accidental deletion or bad import.

If backup/export would move personal records to another jurisdiction, include that transfer in the privacy/legal review.

## 7. Free-tier launch criteria

- No paid features or paid external API required by normal v1 use.
- Source PDFs stay in Drive.
- Database usage monitored against free limits.
- Stale sync clearly shown.
- Supabase pause and recovery tested.
- Vercel Hobby non-commercial eligibility confirmed.
- If a limit is exceeded, show a service-unavailable/stale message rather than inventing a successful sync.
- Never circumvent provider limits or use multiple accounts to evade quotas.
