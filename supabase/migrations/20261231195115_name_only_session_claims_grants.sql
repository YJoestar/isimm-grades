-- M-ARK / ISIMM Results — name-only anonymous session claims, grant repair and RPCs
-- Forward-only and additive with respect to table data: no rows are deleted or
-- rewritten, RLS stays enabled on every table, and no migration is destructive.
--
-- Why this migration exists:
-- 1. 20261230000002_import_tracking.sql ran
--      revoke all on all tables in schema public from anon, authenticated;
--    which silently removed every grant from migration 1 (profiles, claims,
--    programme_families, notifications, etc.), leaving PostgREST returning
--    42501 permission denied on all tables.
-- 2. Name-only login uses Supabase Anonymous Auth (Postgres role authenticated,
--    JWT is_anonymous = true). Each anonymous Auth user selects ONE candidate
--    explicitly; multiple users may select the same candidate (never first-wins).
-- 3. Direct client INSERT/UPDATE on profile_name_claims is removed so a client
--    cannot bypass single-active-selection semantics, select a non-available
--    candidate, or un-revoke a claim. Writes go through SECURITY DEFINER RPCs
--    that key exclusively on auth.uid() and never accept a user_id parameter.
--
-- Rollback notes (apply only as a new forward migration after human review):
--   - Drop functions public.select_name_candidate(uuid),
--     public.clear_name_candidate_selection(), public.get_my_selected_candidate();
--   - Re-grant INSERT/UPDATE on profile_name_claims only if restoring the old
--     direct-table write model (not recommended for name-only sessions);
--   - Re-grant select on the reference/account tables listed below if reverting
--     solely the m2 grant repair. Do NOT re-grant document/grade/candidate tables
--     to anon/authenticated.

begin;

-- Re-establish a deterministic grant baseline atomically inside this transaction.
-- RLS remains enabled the entire time; no data is touched.
revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

revoke all on schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;

-- Trigger helper is internal-only.
revoke all on function public.mark_set_updated_at() from public, anon, authenticated;

-- Non-personal reference labels: public read via explicit grants + RLS.
grant select on public.programme_families to anon, authenticated;
grant select on public.academic_levels to anon, authenticated;

drop policy if exists programme_families_public_read on public.programme_families;
create policy programme_families_public_read on public.programme_families
  for select to anon, authenticated using (true);

drop policy if exists academic_levels_public_read on public.academic_levels;
create policy academic_levels_public_read on public.academic_levels
  for select to anon, authenticated using (true);

-- Document metadata is NOT granted to anon/authenticated PostgREST roles.
-- The m1 "using (true)" document read policies are removed so that a future
-- accidental table grant cannot silently expose document metadata. Document
-- browsing is served only by server routes gated on PUBLIC_ARCHIVE_ENABLED.
drop policy if exists documents_public_read on public.documents;
drop policy if exists document_versions_public_read on public.document_versions;
drop policy if exists document_metadata_public_read on public.document_metadata;
drop policy if exists document_events_public_read on public.document_events;

-- Account preferences: owner-scoped rows only (id = auth.uid()).
grant select (id, locale, theme, created_at, updated_at),
  insert (id, locale, theme),
  update (locale, theme, updated_at)
  on public.profiles to authenticated;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Name claims: users may READ only their own rows. All writes go through the
-- RPCs below (no INSERT, UPDATE or DELETE privilege for authenticated).
grant select (id, user_id, candidate_id, claim_status, created_at, revoked_at)
  on public.profile_name_claims to authenticated;

drop policy if exists claims_select_own on public.profile_name_claims;
create policy claims_select_own on public.profile_name_claims
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists claims_insert_own_unverified on public.profile_name_claims;
drop policy if exists claims_revoke_own on public.profile_name_claims;

-- Prevents duplicate active rows for the same user+candidate, while deliberately
-- allowing multiple distinct users to select the same candidate.
-- Note: intentionally NOT a unique index on candidate_id alone, and NOT a unique
-- index on user_id alone (legacy data is never deleted by this migration).
create unique index if not exists profile_name_claims_active_user_candidate_idx
  on public.profile_name_claims (user_id, candidate_id)
  where revoked_at is null;

create index if not exists idx_profile_name_claims_active_user
  on public.profile_name_claims (user_id)
  where revoked_at is null;

-- Notification and issue-report tables: restore owner-scoped authenticated
-- grants removed by migration 2. RLS policies remain owner-scoped.
grant select, update (read_at) on public.notifications to authenticated;
drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists notifications_mark_read_own on public.notifications;
create policy notifications_mark_read_own on public.notifications
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update on public.notification_preferences to authenticated;
drop policy if exists notification_preferences_own on public.notification_preferences;
create policy notification_preferences_own on public.notification_preferences
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.push_subscriptions to authenticated;
drop policy if exists push_subscriptions_own on public.push_subscriptions;
create policy push_subscriptions_own on public.push_subscriptions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert on public.issue_reports to authenticated;
drop policy if exists issue_reports_select_own on public.issue_reports;
create policy issue_reports_select_own on public.issue_reports
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists issue_reports_insert_own on public.issue_reports;
create policy issue_reports_insert_own on public.issue_reports
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'open'
    and admin_resolution_note is null
  );

-- Restricted operational and academic tables (grade_records,
-- student_name_candidates, student_name_candidate_records, sync_runs,
-- admin_audit_log, import_batches, import_file_records) and document tables have
-- NO anon/authenticated table grants and NO client policies. They are reached
-- only by server-side service-role code after server-side authorization.

-- Atomically select (or switch to) one candidate for the current Auth user.
-- Accepts NO user_id argument: auth.uid() is the sole identity source.
-- Safe for both permanent and anonymous Auth users; anonymous users are allowed
-- to self-claim because that is the product flow, with claim_status fixed to
-- 'self_claimed_unverified'.
create or replace function public.select_name_candidate(p_candidate_id uuid)
returns table (candidate_id uuid, claim_status text, selected_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_selected_at timestamptz;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_candidate_id is null then
    raise exception 'candidate_required' using errcode = '22004';
  end if;

  -- Serialize concurrent selection changes for this user so two parallel
  -- requests cannot both leave active claims.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_uid::text, 0));

  -- Candidate must exist and be available in the private index.
  if not exists (
    select 1
    from public.student_name_candidates c
    where c.id = p_candidate_id
      and c.candidate_status = 'available'
  ) then
    raise exception 'candidate_not_available' using errcode = 'P0002';
  end if;

  -- One active selected candidate per session: revoke other active selections.
  update public.profile_name_claims pc
    set revoked_at = pg_catalog.now()
    where pc.user_id = v_uid
      and pc.revoked_at is null
      and pc.candidate_id <> p_candidate_id;

  -- Idempotent retry: reuse an existing active claim for the same candidate.
  select pc.created_at into v_selected_at
    from public.profile_name_claims pc
    where pc.user_id = v_uid
      and pc.candidate_id = p_candidate_id
      and pc.revoked_at is null
    order by pc.created_at desc
    limit 1;

  if v_selected_at is null then
    insert into public.profile_name_claims (user_id, candidate_id, claim_status, revoked_at)
    values (v_uid, p_candidate_id, 'self_claimed_unverified', null)
    returning created_at into v_selected_at;
  end if;

  return query select p_candidate_id, 'self_claimed_unverified'::text, v_selected_at;
end;
$$;

revoke all on function public.select_name_candidate(uuid) from public, anon;
grant execute on function public.select_name_candidate(uuid) to authenticated;

comment on function public.select_name_candidate(uuid) is
  'Atomically selects one available candidate for auth.uid() (revoking other active selections). Always self_claimed_unverified. Never takes user_id.';

-- Clears the active selected candidate for the current Auth user without
-- deleting the Auth session or touching other users' rows.
create or replace function public.clear_name_candidate_selection()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_count integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_uid::text, 0));

  update public.profile_name_claims pc
    set revoked_at = pg_catalog.now()
    where pc.user_id = v_uid
      and pc.revoked_at is null;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.clear_name_candidate_selection() from public, anon;
grant execute on function public.clear_name_candidate_selection() to authenticated;

comment on function public.clear_name_candidate_selection() is
  'Revokes all active name selections for auth.uid() and returns the count revoked.';

-- Returns ONLY the caller's active selected candidate and safe context labels
-- (never marks, CIN, matricule, source_row_count or normalized_full_name).
create or replace function public.get_my_selected_candidate()
returns table (
  candidate_id uuid,
  display_name text,
  programme_family_id text,
  level_label text,
  cohort_context text,
  group_context text,
  claim_status text,
  selected_at timestamptz
)
language plpgsql
security definer
set search_path = ''
stable
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  return query
    select
      c.id,
      c.display_name,
      c.programme_family_id,
      al.raw_label,
      c.cohort_context,
      c.group_context,
      pc.claim_status,
      pc.created_at
    from public.profile_name_claims pc
    join public.student_name_candidates c on c.id = pc.candidate_id
    left join public.academic_levels al on al.id = c.academic_level_id
    where pc.user_id = v_uid
      and pc.revoked_at is null
    order by pc.created_at desc, pc.id desc
    limit 1;
end;
$$;

revoke all on function public.get_my_selected_candidate() from public, anon;
grant execute on function public.get_my_selected_candidate() to authenticated;

comment on function public.get_my_selected_candidate() is
  'Returns the caller active selected candidate and safe context labels, or zero rows. Scoped strictly to auth.uid().';

commit;
