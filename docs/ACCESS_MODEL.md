# Access Model: Supabase Accounts and Self-Claimed Student Names

## 1. Owner decisions

- Visitors start an anonymous Supabase Auth session by entering a name found in the grade PDFs.
- A name-only session is not a persistent, recoverable account. Anyone who knows a name can start a session using it.
- No ISIMM student verification, institutional email requirement, student card check or admin approval is required.
- One administrator manages the service.
- Supabase + Vercel are the chosen stack.
- Name linking is always `self_claimed_unverified`; it must never be called verified identity.

See `NAME_BASED_ACCOUNT_LINKING.md` for complete behavior and the associated impersonation/homonym risks. See `SUPABASE_VERCEL_SETUP.md` for deployment and authentication configuration.

## 2. Authentication vs. student identity

The name-only flow starts an anonymous Supabase session after the server finds a matching candidate. The name itself does not prove identity or ownership of the record.

This selection is not proof that the user is that student. Any user who can create an account can search and select another student's name. The product must disclose this clearly. RLS protects one account's saved profile/claim rows from other accounts, but it cannot turn an unverified name claim into private student identity.

Name-only access is intentionally impersonable: names are not unique or secret, and another visitor can start a session using the same name. The browser's anonymous Supabase session is retained by its auth cookies, but there is no name-based account recovery or cross-device sign-in.

## 3. Name search

- Search source: every `Nom` and `Prénom` occurrence extracted from the one configured Drive root's grade PDFs.
- Search is public because it supplies the name-only sign-in form; keep it minimum-length, rate-limited and bounded.
- Minimum query length: three characters; maximum query length: reasonable bounded input (for example 80 characters).
- Return a maximum of 10–20 candidate groups per request.
- Search is case-insensitive and accent-insensitive; preserve original source spelling for display.
- Candidate suggestions show full name and minimal context such as programme family, level, academic year/cohort and group when needed to distinguish duplicate names.
- Never show marks, CIN or matricule in candidate suggestions.
- Never expose a global candidates table to direct client selection. Use a server endpoint that rate-limits and returns only bounded results.

## 4. Candidate/claim behavior

- Candidate groups use exact normalized full name plus compatible programme/level/cohort context.
- Do not globally merge matching names across unrelated programmes, levels or cohorts.
- Do not fuzzy-merge spelling variants. User may select another separate candidate group where appropriate; any alias merge requires explicit admin review and provenance.
- Duplicate name groups remain separate. If they cannot be distinguished safely, mark ambiguous and hold for admin review.
- Multiple accounts may claim the same candidate. Do not reserve a name for the first claimant; there is no identity proof to justify exclusivity.
- One account may claim more than one candidate group to cover separately indexed academic contexts, but each link remains unverified.
- A user can revoke their own claims.

## 5. What an account can read

The account dashboard may show descriptive aggregate analysis for candidate groups that account actively selected. Queries must validate the signed-in account and scope claims to its user ID. Public per-PDF analysis may show aggregate numeric mark and class statistics but must never show individual names or ranks.

Profile analytics are based on self-claimed, unverified names. The warning that another account can select the same name must appear next to the analysis. Do not present it as private identity proof or an official transcript. Keep assessment types separate in subject breakdowns; class-wide averages combine available mark entries and are descriptive rather than like-for-like student averages.

Never call the page an official transcript or complete academic history. Use “Records linked to your selected name” / “Résultats associés au nom sélectionné”. Explain that the archive may be incomplete and that name linking is not verified.

## 6. RLS and endpoints

- Enable Supabase RLS on all application tables.
- `profiles`: user can read/update only their own row, keyed by `auth.uid()`.
- `profile_name_claims`: user can read/create/revoke only their own claims.
- Claim status is immutable to the client and stays `self_claimed_unverified`.
- Grade records are not directly selectable by `anon` or by every `authenticated` user. Use tested RLS through selected candidate links or a server-side query after validating the session.
- Name search runs through a bounded server endpoint; no unbounded public table access, export or enumeration.
- Use `supabase.auth.getUser()` on the server to validate the session.
- The Supabase secret/service-role key is server-only and never exposed to the client.
- Admin authorization uses server-managed `app_metadata` or an immutable user UUID, not client-controlled `user_metadata`.

## 7. Release gate

Although the owner confirms permission to use the source folder, before production name indexing/search, document the permission scope for extracting, storing, searching and displaying identifiable student names and marks. Confirm the applicable Tunisian privacy and international-transfer requirements for Supabase/Vercel hosting.

If the gate is not cleared, use synthetic data or an archive-only release. Do not silently treat public folder access as a complete legal assessment.
