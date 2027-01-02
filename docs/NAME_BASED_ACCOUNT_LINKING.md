# Name-Based Student Account Linking

**Owner decision:** Visitor enters a name found in the grade PDFs to start an anonymous session, then may link a matching candidate. No institutional student verification is required.

**Critical terminology:** This is a **self-claimed, unverified profile association**. It is not identity verification, proof of enrollment, or proof that the person owns the named academic record.

## 1. Name-only session limitations

The shipped login flow searches names from the indexed grade sheets; only after the visitor explicitly selects an available candidate does the server start (or reuse) an anonymous Supabase Auth session and associate that candidate.

- A name is not a secret and does not prove the visitor is the student appearing in the PDF.
- Anyone who knows a listed name can start a session using it.
- The anonymous session is retained in the browser's Supabase auth cookies; the visitor cannot recover it by name on another browser or device.
- Name selection records a self-claimed profile association; it does not verify identity.
- No ISIMM institutional email, student card, matricule check, CIN check or admin approval is required in the requested MVP.

Name-only login is intentionally not identity verification. Keep the impersonation warning visible anywhere a visitor enters or claims a name.

## 2. Onboarding flow

1. User opens **Sign in** (`/sign-up` redirects to `/sign-in`; there is no email/password account creation).
2. User searches by first name, family name or full name in the public, bounded suggestions.
3. Search suggestions are built from all available name candidates extracted from supported PDFs, showing only non-sensitive context labels.
4. User explicitly selects one matching candidate. Only then does the server start (or reuse) an anonymous Supabase session and call the `select_name_candidate(uuid)` RPC to store one `self_claimed_unverified` claim linked to the anonymous `auth.users.id`.
5. A confirmation notice states that the name association is self-selected and unverified.
6. `/account` displays records and descriptive statistics for the one selected candidate.
7. User can clear the active selection via `clear_name_candidate_selection()` / `/api/names/claim`. Clearing browser auth cookies loses access to that anonymous session; there is no recovery by name.

Returning visitors in the same browser continue using their existing anonymous session and active selected candidate. A new browser or cleared cookie starts a different anonymous session; selecting another candidate revokes the previous selection for that Auth user.

### Implementation status

Name suggestions use the public `/api/names/search` (min 3, max 80 chars, max 15 results, 10 req/min per IP in-memory rate limit, allowlisted DTOs). `/name-select` calls `/api/names/claim` and `signInAction` uses `select_name_candidate`; both are decoupled from `NAME_CLAIM_ENABLED` so name-only entry works. Candidate IDs are validated as any 8-4-4-4-12 hex PostgreSQL `uuid`, not RFC 4122 v1–v5 only. Direct client writes to `profile_name_claims` are denied. The admin review/import side is at `/admin/import`, restricted to a permanent Supabase Auth user pinned in `ADMIN_USER_ID`.

## 3. Auth configuration and no-verification choice

Use Supabase anonymous Auth sessions. The owner does not want institutional/student verification and explicitly requested name-only access. No email, password, OTP or sign-up flow is used by the application (`/sign-up` redirects to `/sign-in`).

**Superseded history:** Earlier planning considered email/password accounts with `Confirm Email = OFF` (which implicitly confirms any submitted email address without proving ownership and breaks recovery for mistyped addresses). That flow is not implemented and must not be added without a new owner decision. Even a future email-confirmation or OAuth option would not prove that the user is the named student.

Apply strict rate limits and disclose that a name-only session is impersonable and cannot be recovered across browsers or devices.

Official documentation: https://supabase.com/docs/guides/auth/general-configuration and https://supabase.com/docs/guides/auth/passwords

## 4. Search corpus and normalization

The search corpus is built only from the names in grade sheets under the one configured Drive root.

At extraction time, store:

- `first_name_raw` and `family_name_raw` exactly as printed;
- `full_name_raw` assembled according to the stable source columns;
- `name_search_normalized` for search only;
- source document version, page and row pointers;
- limited academic context required to disambiguate candidates.

Do not extract or store the CIN column. Do not use matricule as the account identity key. Do not expose matricule in the candidate picker.

Suggested deterministic normalization:

1. Unicode normalize (NFKC or an explicitly tested equivalent).
2. Trim leading/trailing whitespace.
3. Collapse repeated whitespace.
4. Case-fold.
5. Normalize apostrophes and common hyphen variants for search.
6. Create an accent-insensitive search representation while preserving the original spelling for display.
7. Do not reorder first and family names automatically.
8. Do not use fuzzy matching to attach records to a profile.

Search can be tolerant (prefix/token/accent-insensitive) to help users find a name. **Record linking must be stricter than search matching.** A search suggestion is not itself a database identity merge.

## 5. Candidate construction and duplicate names

Names may repeat. The same name may appear in multiple programmes, levels, academic years or groups. A person may also appear with a different source identifier in another sheet. Therefore:

- Build candidate groups from exact normalized full name plus compatible programme/level/cohort context.
- Keep different context groups separate even if their displayed names are identical.
- Do not globally merge every row with the same name across all years/programmes.
- Do not automatically merge spelling variants or reordered names with fuzzy logic.
- If a name matches multiple candidates, show separate options with non-sensitive context only.
- If two same-name students remain indistinguishable in the same context, mark the candidate as ambiguous and send it to the sole admin review queue. Do not silently combine their rows.
- Never display grades in search suggestions; the picker exists to choose a candidate, not to browse everyone else's marks.
- Do not display CIN. Avoid showing matricule as a disambiguator.

Candidate context may include programme family, academic level, academic year/cohort if known, and teaching/exam group if genuinely needed. Unknown context must be labelled unknown, not inferred.

## 6. Claim behavior

A claim associates an authenticated account (anonymous or permanent) with **one active** candidate group:

`profile_name_claims(user_id, candidate_id, claim_status, created_at, revoked_at)`

Implemented semantics (`supabase/migrations/20261231195115_name_only_session_claims_grants.sql`):

- `claim_status = 'self_claimed_unverified'` for every self-selected link; immutable to the client.
- One active claim per Auth user. `select_name_candidate(uuid)` revokes any previous active selection atomically (with an advisory transaction lock) and is idempotent for the same candidate; `clear_name_candidate_selection()` revokes the active selection. Direct client INSERT/UPDATE/DELETE on `profile_name_claims` is denied.
- Multiple Auth users may claim the same candidate. Do not make the first account that claims a name the exclusive owner; without verification, that would enable name squatting and lock out the actual student.
- Candidate IDs are validated as any 8-4-4-4-12 hex PostgreSQL `uuid` (hash-derived IDs are accepted; RFC 4122 variant nibbles are not required).
- All three RPCs are `SECURITY DEFINER` with `set search_path = ''`, fully qualified names, revoked `public`/`anon` execute and execute granted only to `authenticated`; identity comes solely from `auth.uid()` and no `user_id` argument is accepted.
- Admin can remove a corrupted/abusive candidate link and record a reason, but should not promote a self-claim to “verified” without a separate approved identity-verification method.
- Never call the claim “verified”, “confirmed student”, “official identity” or “ownership of marks”.

## 7. What the account sees

The account dashboard shows grade rows and descriptive statistics for grade rows connected to that account's single active selected candidate. The server must validate the signed-in user, read the selection via `get_my_selected_candidate()` / server-validated claims scoped to `auth.uid()`, and never accept candidate IDs from the browser as authorization. Public per-PDF analysis is aggregate-only and contains no student names or individual ranks.

Every record retains:

- source filename and Drive link;
- document version/hash;
- PDF page and source row pointer;
- original name spelling from the source;
- subject/assessment metadata as found;
- original grade notation (`ABS`, blank, dash, numeric, unparsed);
- parser review status.

Implemented descriptive analysis (`src/lib/analytics/profile-grades.ts`) is limited to numeric `grade_raw_text` entries of the selected candidate: average, median, highest, lowest, and counts of entries `>= 10` and `< 10` labelled "Pass (>= 10)" / "Below 10" (EN) and "Validé (>= 10)" / "En dessous de 10" (FR). Raw notation (`ABS`, blank, dash, `0`) is never converted. No coefficients, weighted averages, credits, rankings, percentiles, predictions or official academic decisions are computed. The threshold counts conflict with the owner's "no pass/fail" exclusion and are an open owner decision / release blocker (`DECISIONS.md` D6). Profile analysis is based on self-claimed records and must display the unverified identity warning beside the analysis. It is not confidential proof that the marks belong to the account holder.

Label the page **“Records linked to your selected name”** / **“Résultats associés au nom sélectionné”**, not “verified results”, “official transcript” or “complete student record”.

## 8. Essential security and privacy warning

Because there is no student identity verification, any person who can start a session can search for and self-claim another student's name. Therefore:

- Supabase Auth authenticates an anonymous session, but does not establish which student the person is.
- RLS can ensure that one account cannot read another account's profile or claim rows, but RLS cannot prove the selected name belongs to the account holder.
- The user-facing record page is not confidential in the meaningful identity sense if anyone can self-claim any candidate.
- Rate limits reduce casual scraping, but do not prevent a determined person from claiming another student's name.
- Do not promise privacy or identity verification. Publish a clear notice before claim confirmation.
- Do not expose all names or all grades through a public database table. `/api/names/search` is a public, constrained server endpoint (no existing session required) with minimum query length 3, maximum 80, max 15 results, 10 req/min per IP in-memory rate limit and generic error behavior.
- The server returns only allowlisted DTO fields (`id`, `displayName`, `programmeFamilyId`, `programmeLabelEn`, `programmeLabelFr`, `levelLabel`, `cohortContext`, `groupContext`), never grade rows, `normalized_full_name`, `source_row_count`, CIN or matricule.
- `NAME_CLAIM_ENABLED` and `PDF_ROW_EXTRACTION_ENABLED` are inert for live name search/claims; the linked Supabase project already holds real candidate names, so data-protection, international-transfer and Vercel Hobby terms remain unresolved release gates.

If the product owner later requires a genuinely private “only my grades” experience, a stronger student-identity proof is unavoidable. No code-only workaround can provide that guarantee while allowing unrestricted name self-claims.

## 9. Database/RLS design requirements

Suggested logical entities:

- `profiles`: one row per `auth.users.id`; locale/theme/preferences only.
- `student_name_candidates`: derived candidate groups; normalized name and minimal context.
- `student_name_candidate_records`: links source grade rows to a candidate group after deterministic grouping/review.
- `profile_name_claims`: one active candidate group self-claimed per Auth user at a time; always unverified; historical revoked rows remain.
- `grade_records`: source-scoped grade rows with provenance; raw name preserved where authorized/necessary; no CIN.

RLS requirements:

- `profiles`: user may select/update only where `id = auth.uid()`.
- `profile_name_claims`: user may `SELECT` only their own rows; no direct INSERT/UPDATE/DELETE grant. All writes go through `select_name_candidate(uuid)` and `clear_name_candidate_selection()`; selection reads use `get_my_selected_candidate()`. These three reviewed `SECURITY DEFINER` RPCs use `set search_path = ''`, fully qualified names, revoked `public`/`anon` execute and `auth.uid()`-derived identity only.
- Migration `20261231195115_name_only_session_claims_grants.sql` revoked all `anon`/`authenticated` table grants from migration 1 and restored only minimal grants; `student_name_candidates`, `student_name_candidate_records`, `grade_records` and document tables have no client grants. Serve an account's selected-candidate records through server-validated service-role queries.
- Name search: public, bounded server route (`/api/names/search`) using a server-only service-role client; no existing session required. Never expose the service/secret key to the browser.
- Admin: requires a permanent Supabase Auth user pinned in `ADMIN_USER_ID` (or server-managed `app_metadata` role); anonymous sessions are denied, there is no admin sign-in UI, and `user_metadata` / client-supplied roles are never trusted.
- Add automated RLS tests for two different users and for two accounts claiming the same candidate.

Supabase references:

- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/auth/managing-user-data
- https://supabase.com/docs/guides/auth/server-side/creating-a-client?framework=nextjs

## 10. UX copy required

English:

> Choose the name that appears in the grade sheets. This links the matching archive records to your account, but ISIMM student identity is not verified. Another person may be able to select the same name. The records are source-derived and may be incomplete or incorrectly extracted.

French:

> Choisissez le nom qui apparaît sur les relevés de notes. Cette sélection associe à votre compte les documents d’archives correspondants, mais l’identité de l’étudiant n’est pas vérifiée par l’ISIMM. Une autre personne peut sélectionner le même nom. Les résultats proviennent des documents sources et peuvent être incomplets ou mal extraits.

Keep this notice adjacent to the confirm action, not hidden in a legal page.
