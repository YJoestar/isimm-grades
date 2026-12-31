# Name-Based Student Account Linking

**Owner decision:** Student creates an account, searches their name from names extracted from the grade PDFs, selects the matching candidate, and links that candidate to their account. No institutional student verification is required.

**Critical terminology:** This is a **self-claimed, unverified profile association**. It is not identity verification, proof of enrollment, or proof that the person owns the named academic record.

## 1. Why login and student identity are separate

Use Supabase Auth to authenticate the account (email + password). After signup, the user searches for their name and selects a candidate from the indexed grade-sheet names.

- Login proves control of the Supabase account credentials.
- Name selection records the name/profile the user says belongs to them.
- Name selection does not prove that the user is the student appearing in the PDF.
- No ISIMM institutional email, student card, matricule check, CIN check or admin approval is required in the requested MVP.

Do not use the student's name as the authentication credential. Names are not unique and are not secrets. Returning users sign in with their account email and password; name search is the onboarding/profile-linking step, not the login identifier.

## 2. Onboarding flow

1. User opens **Create account**.
2. User registers with email and password through Supabase Auth.
3. After successful account creation, show **Find your name in the grade archive**.
4. User searches by first name, family name or full name.
5. Search suggestions are built from all names extracted from the supported PDFs.
6. User selects the matching candidate using only non-sensitive context labels (programme family, academic level, academic year/cohort where known, teaching/exam group only if needed to disambiguate).
7. Show a confirmation notice: “This name association is self-selected and has not been verified by ISIMM.”
8. User confirms. Store a claim row linked to the authenticated Supabase `auth.users.id`.
9. Dashboard displays the source records associated with the selected candidate(s), with links to the original PDFs/pages.
10. User can later add another candidate (e.g. a separately indexed cohort or documented name variant), remove a claim, change preferences, or delete the account through the supported account-deletion process.

Returning users sign in with email/password. Do not require them to search and choose a name on every login.

### Implementation status

The onboarding step is implemented as the `/name-select` page, reached automatically after sign-up when `NAME_CLAIM_ENABLED` is true (otherwise the app continues to `/account`). It calls the bounded `/api/names/search` (authenticated, minimum length, rate-limited, max 15 results) and `/api/names/claim` (self-claimed, server-fixed status). Claims are read back via `GET /api/names/claim` and can be revoked by the user. The admin review/import side is at `/admin/import`.

## 3. Auth configuration and no-verification choice

Use Supabase Auth email + password. The owner does not want institutional/student verification.

For the lowest-friction free MVP, the owner may choose Supabase `Confirm Email = OFF`. Supabase documents that this implicitly confirms any submitted email address without proving ownership. Make this trade-off visible:

- Users must enter an email address they control.
- If they mistype it or cannot access it, password recovery may not be possible.
- Disabling email confirmation does not verify the student identity and does not make name claims trustworthy.
- A future email-confirmation or OAuth option may improve account/email recovery, but neither proves that the user is the named student.

Do not create fake email addresses from student names or matricules. Do not authenticate using names alone. Require a strong password, use Supabase Auth's rate/attack protections, and test recovery on the actual free-tier email configuration before claiming it works.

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

A claim associates an authenticated account with one candidate group:

`profile_name_claims(user_id, candidate_id, claim_status, created_at, revoked_at)`

Recommended semantics:

- `claim_status = 'self_claimed_unverified'` for every student-created link.
- One user may link more than one candidate group if their source records are split across years or documented name variants.
- Multiple user accounts may claim the same candidate. Do not make the first account that claims a name the exclusive owner; without verification, that would enable name squatting and lock out the actual student.
- A user can revoke their own claim.
- Admin can remove a corrupted/abusive candidate link and record a reason, but should not promote a self-claim to “verified” without a separate approved identity-verification method.
- Never call the claim “verified”, “confirmed student”, “official identity” or “ownership of marks”.

## 7. What the account sees

The account dashboard may show aggregate analysis for grade rows connected to that account's active selected candidate group(s). The server must validate the signed-in user and scope every query to `profile_name_claims.user_id = auth.uid()`; never accept candidate IDs from the browser as authorization. Public per-PDF analysis is aggregate-only and contains no student names or individual ranks.

Every record retains:

- source filename and Drive link;
- document version/hash;
- PDF page and source row pointer;
- original name spelling from the source;
- subject/assessment metadata as found;
- original grade notation (`ABS`, blank, dash, numeric, unparsed);
- parser review status.

Allowed descriptive analysis is limited to source mark entries: count, average, median, quartiles, standard deviation, distribution, and subject/assessment/semester or document breakdowns. Do not calculate coefficients, final grades, validation, credits, projections, or student rankings. Class averages combine available assessments and are descriptive, not like-for-like student averages. Profile analysis is based on self-claimed records and must display the unverified identity warning beside the analysis. It is not confidential proof that the marks belong to the account holder.

Label the page **“Records linked to your selected name”** / **“Résultats associés au nom sélectionné”**, not “verified results”, “official transcript” or “complete student record”.

## 8. Essential security and privacy warning

Because there is no student identity verification, any person who can create an account can search for and self-claim another student's name. Therefore:

- Supabase Auth authenticates an account, but does not establish which student the person is.
- RLS can ensure that one account cannot read another account's profile or claim rows, but RLS cannot prove the selected name belongs to the account holder.
- The user-facing record page is not confidential in the meaningful identity sense if anyone can self-claim any candidate.
- Rate limits and requiring an account reduce casual scraping, but do not prevent a determined person from claiming another student's name.
- Do not promise privacy or identity verification. Publish a clear notice before claim confirmation.
- Do not expose all names or all grades through a public database table. Search must be a constrained server endpoint requiring an authenticated Supabase session, with minimum query length, rate limit, maximum result count and generic error behavior.
- The server should return only name and minimal disambiguating context, never the grade rows or identifiers in the search suggestion payload.

If the product owner later requires a genuinely private “only my grades” experience, a stronger student-identity proof is unavoidable. No code-only workaround can provide that guarantee while allowing unrestricted name self-claims.

## 9. Database/RLS design requirements

Suggested logical entities:

- `profiles`: one row per `auth.users.id`; locale/theme/preferences only.
- `student_name_candidates`: derived candidate groups; normalized name and minimal context.
- `student_name_candidate_records`: links source grade rows to a candidate group after deterministic grouping/review.
- `profile_name_claims`: one or more candidate groups self-claimed by an account; always unverified.
- `grade_records`: source-scoped grade rows with provenance; raw name preserved where authorized/necessary; no CIN.

RLS requirements:

- `profiles`: user may select/update only where `id = auth.uid()`.
- `profile_name_claims`: user may select/insert/delete only their own rows; user cannot change `claim_status` to verified.
- `grade_records`: do not grant broad direct `SELECT` to `anon` or `authenticated`. Serve an account's claimed records through a server-validated query or carefully tested RLS relationship.
- Name search: authenticated server route validates session using Supabase server client, then performs a bounded privileged query. Service/secret key is server-only and never exposed to browser.
- Admin: use an immutable admin user UUID or server-managed `app_metadata`; never trust `user_metadata` or a client-supplied role.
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
