# Access Model: Supabase Accounts and Self-Claimed Student Names

## 1. Owner decisions

- Visitors explicitly select one available name candidate from the bounded search suggestions; the server then starts (or reuses) an anonymous Supabase Auth session and associates that candidate. There is no email/password student flow; `/sign-up` redirects to `/sign-in`.
- A name-only session is not a persistent, recoverable account. Anyone who knows a name can start a session by selecting it.
- No ISIMM student verification, institutional email requirement, student card check or admin approval is required.
- One administrator manages the service.
- Supabase + Vercel are the chosen stack.
- Name linking is always `self_claimed_unverified`; it must never be called verified identity.

See `NAME_BASED_ACCOUNT_LINKING.md` for complete behavior and the associated impersonation/homonym risks. See `SUPABASE_VERCEL_SETUP.md` for deployment and authentication configuration.

## 2. Authentication vs. student identity

The name-only flow starts an anonymous Supabase session only after the visitor explicitly selects an available candidate from the search suggestions, then links that candidate via the `select_name_candidate` RPC. The name itself does not prove identity or ownership of the record.

This selection is not proof that the user is that student. Any visitor who can search names can select another student's name. The product must disclose this clearly. RLS protects one account's saved profile/claim rows from other accounts, but it cannot turn an unverified name claim into private student identity.

Name-only access is intentionally impersonable: names are not unique or secret, and another visitor can start a session using the same name. The browser's anonymous Supabase session is retained by its auth cookies, but there is no name-based account recovery or cross-device sign-in.

## 3. Name search

- Search source: every `Nom` and `Prénom` occurrence extracted from the one configured Drive root's grade PDFs.
- `/api/names/search` is public (no existing Supabase session) because it supplies the name-only sign-in form.
- Minimum query length: 3 characters; maximum query length: 80 characters; at most 15 results per request; 10 requests/minute per client IP via an in-memory rate limit (best-effort per Vercel function instance) from `src/lib/auth/name-login.ts` and `src/lib/auth/rate-limit.ts`.
- Search is case-insensitive and accent-insensitive; preserve original source spelling for display.
- Candidate suggestions are allowlisted DTOs: `id`, `displayName`, `programmeFamilyId`, `programmeLabelEn`, `programmeLabelFr`, `levelLabel`, `cohortContext`, `groupContext`.
- Never show `normalized_full_name`, `source_row_count`, marks, CIN or matricule in candidate suggestions.
- Never expose a global candidates table to direct client selection. Use the bounded server endpoint with the service-role key held server-only.

## 4. Candidate/claim behavior

- Candidate groups use exact normalized full name plus compatible programme/level/cohort context.
- Do not globally merge matching names across unrelated programmes, levels or cohorts.
- Do not fuzzy-merge spelling variants. User may select another separate candidate group where appropriate; any alias merge requires explicit admin review and provenance.
- Duplicate name groups remain separate. If they cannot be distinguished safely, mark ambiguous and hold for admin review.
- Candidate IDs are accepted as any 8-4-4-4-12 hexadecimal PostgreSQL `uuid` string; imported IDs may be hash-derived and do not have to follow RFC 4122 version/variant nibbles (`src/lib/auth/name-login.ts`).
- Each Auth user has **one active** `self_claimed_unverified` claim at a time. Selecting a new candidate revokes the previous active claim; `clear_name_candidate_selection()` / `/api/names/claim` can clear it. Direct client writes to `profile_name_claims` are denied; all writes go through hardened `SECURITY DEFINER` RPCs keyed solely on `auth.uid()`.
- Multiple Auth users may claim the same candidate. Do not reserve a name for the first claimant; there is no identity proof to justify exclusivity.

## 5. What an account can read

The account dashboard shows descriptive statistics (average, median, highest, lowest, and counts of numeric entries `>= 10` and `< 10` labelled "Pass (>= 10)" / "Below 10" in EN and "Validé (>= 10)" / "En dessous de 10" in FR) computed from numeric `grade_raw_text` of the selected candidate only (`src/lib/analytics/profile-grades.ts`). Queries validate the signed-in account and scope claims to its user ID. Public per-PDF analysis may show aggregate numeric mark and class statistics but must never show individual names or ranks. No coefficients, weighted averages, credits, rankings, percentiles, predictions or official academic decisions are computed. The `>= 10` / `< 10` threshold counts conflict with the owner's "no pass/fail" exclusion and remain an open owner decision / release blocker; see `DECISIONS.md` D6.

Profile analytics are based on self-claimed, unverified names. The warning that another account can select the same name must appear next to the analysis. Do not present it as private identity proof or an official transcript.

Never call the page an official transcript or complete academic history. Use “Records linked to your selected name” / “Résultats associés au nom sélectionné”. Explain that the archive may be incomplete and that name linking is not verified.

## 6. RLS and endpoints

- Enable Supabase RLS on all application tables.
- `profiles`: user can read/update only their own row, keyed by `auth.uid()`.
- `profile_name_claims`: user can read only their own rows; all writes go through the three reviewed `SECURITY DEFINER` RPCs (`select_name_candidate(uuid)`, `clear_name_candidate_selection()`, `get_my_selected_candidate()`) with `set search_path = ''`, fully qualified names, minimal execute grants and `auth.uid()`-derived identity only. Direct client INSERT/UPDATE/DELETE is denied.
- Claim status is immutable to the client and stays `self_claimed_unverified`.
- Migration `20261231195115_name_only_session_claims_grants.sql` revoked all `anon`/`authenticated` table grants and restored only minimal grants (reference labels, owner-scoped profile/claim/notification/preference/issue-report tables). Grade, candidate, candidate-record and document tables have no `anon`/`authenticated` grants; data is served through server-side queries after validating the session.
- Name search runs through a bounded public server endpoint; no unbounded public table access, export or enumeration.
- Use `supabase.auth.getUser()` on the server to validate authenticated sessions; session refresh and `Cache-Control: private, no-store` headers run in `src/proxy.ts` (Next.js 16).
- The Supabase secret/service-role key is server-only and never exposed to the client.
- Admin authorization requires a permanent Supabase Auth user pinned in `ADMIN_USER_ID` (or server-managed `app_metadata` role), never client-controlled `user_metadata`; anonymous sessions are denied and there is no admin sign-in UI.

## 7. Release gate

Although the owner confirms permission to use the source folder, the linked Supabase project (`etqhlnkvhyafyrlmroez`, `eu-west-1`) already contains real candidate names and a live name-search/claim flow. `NAME_CLAIM_ENABLED` and `PDF_ROW_EXTRACTION_ENABLED` are inert for those live routes and must not be described as protecting production from real student data. Document the permission scope for extracting, storing, searching and displaying identifiable student names and marks, confirm the applicable Tunisian privacy and international-transfer requirements for Supabase/Vercel hosting, and clarify Vercel Hobby terms before release.

Real-data authorization, Tunisian data-protection/international-transfer review and Vercel Hobby terms remain unresolved release gates. If they are not cleared, restrict or withdraw the live real-name flow; do not silently treat public folder access as a complete legal assessment.
