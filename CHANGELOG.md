# Changelog

## 1.5.0 — Name-only login fix and documentation reconciliation

- Fixed the name-only sign-in failure on hash-derived candidate UUIDs: `isValidUuid()` in `src/lib/auth/name-login.ts` now accepts any 8-4-4-4-12 hexadecimal PostgreSQL `uuid` instead of RFC 4122 variant-only IDs (919 of the first 1000 seeded candidates previously fell back to an unlinked anonymous session and showed "No name selected yet").
- Required an explicit `candidateId` in `src/app/auth/actions.ts`, removed the `display_name` user-metadata fallback, and kept the submit button disabled until a candidate is selected (`src/app/auth/AuthForm.tsx`).
- Fixed a form-reset state desync in `src/components/CandidateSearchPicker.tsx` so a failed submit no longer leaves the input blank while component state still holds the previous query.
- Added `allowedDevOrigins: ['127.0.0.1']` in `next.config.ts` so Next.js 16 dev serves client bundles to `127.0.0.1`; gitignored `supabase/.temp/`.
- Corrected misleading EN/FR privacy copy in `src/lib/i18n/dictionaries.ts` and updated unit/e2e tests (61 unit tests and 13 Playwright e2e tests pass; typecheck and lint pass).
- Added `DECISIONS.md` (D1–D12) and `RELEASE_CHECKLIST.md`; reconciled root and `docs/` specifications with the shipped implementation, including the unresolved descriptive-statistics owner decision and real-data legal/hosting gates.

## 1.4.0 — Brand research and visual identity

- Added public-web research on ISIMM institutional context, student-club/social presence, campus photography and adjacent student projects.
- Added a provisional naming recommendation: M-ARK — ISIMM Results, with explicit trademark/domain/social-handle clearance requirements and screened-out alternatives.
- Added a photo reference board with rights/permission warnings; external photos are research references, not bundled production assets.
- Added a proposed campus-inspired visual system: architectural blue, cool paper/limestone, deep ink and restrained warm amber; documented that these are not official ISIMM brand colours.
- Reworked `DESIGN.md` to remove the previous green-first palette and align Claude Code instructions with the researched visual direction.
- Updated the master prompt, Claude instructions, README and research sources so the working identity is consistently described as provisional.

## 1.3.0 — Owner stack/account/PDF clarifications

- Locked the owner-selected production stack to Next.js + TypeScript, Supabase PostgreSQL/Auth and Vercel.
- Added explicit setup guidance for Supabase Auth, `@supabase/ssr`, RLS, region selection, Vercel Function placement and free-tier constraints.
- Documented the chosen name-based onboarding: account signup, search extracted PDF names, select a candidate, acknowledge an unverified self-claim; returning users sign in normally.
- Added the owner confirmation that all supplied grade sheets share one logical table format and specified the single parser profile `ISIMM_STANDARD_GRADE_SHEET_V1`.
- Recorded that no student verification is performed and explained name impersonation/homonym risks.
- Added a separate Vercel Hobby terms gate after reviewing the current terms: personal/non-commercial use, `Your Content` Model Training and third-party-benefit clauses require written clarification before real student data is processed through Vercel Hobby.
- Added an owner decisions reference so coding agents do not override confirmed choices.
- Kept academic calculations excluded.

## 1.1.0 — Initial implementation pack

- Initial product, architecture, data, design, privacy, ingestion, admin, notification and QA specification.
