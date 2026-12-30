# Claude Code project instructions

Read these files before implementation:

1. `docs/OWNER_DECISIONS.md`
2. `MASTER_PROMPT.md`
3. `docs/BRAND_RESEARCH.md`
4. `docs/NAME_SHORTLIST.md`
5. `docs/VISUAL_IDENTITY.md`
6. `docs/PHOTO_REFERENCE_BOARD.md`
7. `DESIGN.md`
4. `docs/PRODUCT_SPEC.md`
5. `docs/ACCESS_MODEL.md`
6. `docs/NAME_BASED_ACCOUNT_LINKING.md`
7. `docs/SUPABASE_VERCEL_SETUP.md`
8. `docs/VERCEL_HOBBY_TERMS_CHECK.md`
9. `docs/SECURITY_PRIVACY_TUNISIA.md`
10. `docs/DATASET_AUDIT.md`
11. `docs/CONSISTENT_PDF_TEMPLATE.md`
12. `docs/GOOGLE_DRIVE_INGESTION.md`
13. `docs/PDF_EXTRACTION.md`
14. `docs/ARCHITECTURE.md`
15. `docs/DATA_MODEL.md`
16. `docs/NOTIFICATIONS_PWA.md`
17. `docs/ADMIN_OPERATIONS.md`
18. `docs/I18N_ACCESSIBILITY.md`
19. `docs/QA_ACCEPTANCE.md`
20. `docs/IMPLEMENTATION_ROADMAP.md`

## Non-negotiable product constraints

- Working public brand: M-ARK — ISIMM Results (provisional; not legally cleared and not an official institute brand). Use `ISIMM Results` as neutral fallback if clearance fails.
- One source only: the supplied Google Drive root folder.
- Support Preparatory Cycle, Licence, Engineering Cycle and Master.
- English and French; professional light and dark themes.
- Stack: Next.js + TypeScript, Supabase PostgreSQL/Auth, Vercel. Vercel Hobby is synthetic-data-only until its current terms are clarified for this third-party student-facing project and student-data processing.
- Students create Supabase accounts, then search their name from all indexed PDFs during onboarding and self-select a candidate; returning sign-in uses email/password.
- No institutional/student identity verification. The name claim is not identity proof; any signed-up user can select another person. Every claim is `self_claimed_unverified`; multiple accounts may claim the same candidate. Never represent a claim as verified or private.
- The standard grade-sheet template is consistent according to the owner. Use one primary parser profile with deterministic validation and quarantine deviations.
- One administrator only; server-verified identity using immutable Supabase user UUID or server-managed `app_metadata`.
- No academic calculations of any kind.
- Preserve source notation: `ABS` is not zero; blank is not zero; unknown is not zero.
- Never extract/store CIN. Never use matricule as the student account identity key.
- Original PDFs remain in Drive. Do not commit or bundle them.
- Never invent programme metadata, subject lists, coefficients, averages, credits, status, dates or statistics.
- No production PII in fixtures, logs, screenshots, telemetry or Git.
- RLS on every exposed Supabase table. Supabase secret/service-role key and Drive credentials stay server-side.
- In-app notifications and browser push must not disclose marks or personal identity data.
- Respect `DESIGN.md` and `docs/VISUAL_IDENTITY.md`; use the proposed architectural-blue / cool-paper / restrained-amber palette. Do not reuse official/third-party institutional logos or external photos without permission. Avoid generic AI-generated visual patterns.

## Engineering behavior

- Work in vertical slices and keep app runnable after each slice.
- Use Next.js App Router and `@supabase/ssr` cookie-backed sessions.
- Validate the current Supabase user server-side before sensitive operations.
- Never trust client-side roles or `user_metadata` for authorization.
- Build RLS policies and tests before real records.
- Keep all server secrets out of browser bundles.
- Validate every PDF row against the common template; quarantine uncertain data.
- Search is tolerant; record-to-candidate linking is exact and context-aware.
- Never merge same-name rows across contexts by fuzzy matching.
- Do not expose global name/grade tables to client direct selects.
- Keep personal routes no-store and out of service-worker/CDN caches.
- Never silently swallow import/parser errors.

## Completion requirement

Run tests, lint, type-check, build, RLS integration tests, parser tests, accessibility checks and Playwright visual inspection at 320, 375, 768 and 1440 px in both themes and both languages. Report what was actually executed, all disabled features, the unverified-name risk, legal/hosting gates, and free-tier limits. Do not claim the product is production-ready merely because it compiles.
