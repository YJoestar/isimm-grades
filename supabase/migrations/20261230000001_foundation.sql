-- M-ARK / ISIMM Results — foundational Supabase PostgreSQL schema
-- Source of truth: docs/DATA_MODEL.md, docs/ACCESS_MODEL.md,
-- docs/NAME_BASED_ACCOUNT_LINKING.md, docs/ARCHITECTURE.md.
--
-- Security model: RLS enabled on every table, broad anon/authenticated grants
-- revoked by default, explicit minimal grants and policies added afterwards.
-- No CIN column, no matricule identity column, no academic aggregate tables.
-- Name claims are immutable self_claimed_unverified associations.

begin;

alter default privileges in schema public revoke all on tables from anon, authenticated;
revoke all on schema public from anon, authenticated;
grant usage on schema public to anon, authenticated;

create or replace function public.mark_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create table public.programme_families (
  id text primary key check (id in ('preparatory', 'licence', 'engineering', 'master')),
  label_en text not null,
  label_fr text not null,
  created_at timestamptz not null default now()
);

create table public.academic_levels (
  id uuid primary key default gen_random_uuid(),
  programme_family_id text not null references public.programme_families(id),
  raw_label text not null,
  normalized_slug text,
  confirmation_status text not null default 'unconfirmed'
    check (confirmation_status in ('unconfirmed', 'admin_confirmed', 'source_declared')),
  created_at timestamptz not null default now(),
  unique (programme_family_id, raw_label)
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  drive_file_id text not null unique,
  source_parent_id text,
  source_folder_path text,
  original_name text not null,
  mime_type text not null,
  drive_modified_time timestamptz,
  drive_size_bytes bigint,
  drive_md5_checksum text,
  web_view_link text,
  resource_key_ref text,
  can_download boolean,
  current_version_id uuid,
  status text not null default 'discovered'
    check (status in ('discovered', 'active', 'unsupported', 'inaccessible', 'removed', 'review_required')),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  content_sha256 text not null check (content_sha256 ~ '^[0-9a-f]{64}$'),
  byte_size bigint,
  page_count integer check (page_count is null or page_count > 0),
  parser_name text,
  parser_version text,
  parser_profile text,
  extraction_status text not null default 'not_started'
    check (extraction_status in ('not_started', 'processing', 'succeeded', 'partial', 'failed', 'not_allowed')),
  review_status text not null default 'pending'
    check (review_status in ('pending', 'needs_review', 'approved', 'rejected')),
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (document_id, content_sha256)
);

alter table public.documents
  add constraint documents_current_version_fk
  foreign key (current_version_id) references public.document_versions(id) on delete set null;

create table public.document_metadata (
  id uuid primary key default gen_random_uuid(),
  document_version_id uuid not null unique references public.document_versions(id) on delete cascade,
  programme_family_id text references public.programme_families(id),
  academic_level_id uuid references public.academic_levels(id),
  programme_raw_text text,
  level_raw_text text,
  pdf_declared_semester text,
  drive_folder_semester text,
  subject_raw_text text,
  subject_normalized text,
  assessment_raw_label text,
  teacher_raw_text text,
  date_raw_text text,
  parsed_date date,
  metadata_status text not null default 'needs_review'
    check (metadata_status in ('needs_review', 'approved', 'partial', 'rejected')),
  provenance jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- One source row per document version + page + row. Raw grade text is never coerced.
-- No CIN, no matricule, no grade calculations.
create table public.grade_records (
  id uuid primary key default gen_random_uuid(),
  document_version_id uuid not null references public.document_versions(id) on delete cascade,
  page_number integer not null check (page_number > 0),
  source_row_number integer not null check (source_row_number > 0),
  first_name_raw text,
  family_name_raw text,
  full_name_raw text,
  normalized_full_name text,
  name_parse_status text not null default 'unparsed'
    check (name_parse_status in ('parsed', 'wrapped', 'ambiguous', 'unparsed', 'review_required')),
  grade_raw_text text,
  grade_value_kind text not null
    check (grade_value_kind in ('numeric', 'absence', 'blank', 'dash', 'not_applicable', 'unparsed')),
  grade_decimal numeric check (grade_decimal is null or grade_value_kind = 'numeric'),
  parser_confidence numeric(4, 3) check (parser_confidence is null or (parser_confidence >= 0 and parser_confidence <= 1)),
  review_status text not null default 'needs_review'
    check (review_status in ('needs_review', 'approved', 'rejected')),
  source_row_fingerprint text not null,
  created_at timestamptz not null default now(),
  unique (document_version_id, page_number, source_row_number)
);

-- Candidate groups: exact normalized name + compatible academic context only.
-- Deliberately no unique constraint on normalized_full_name alone.
create table public.student_name_candidates (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  normalized_full_name text not null,
  programme_family_id text references public.programme_families(id),
  academic_level_id uuid references public.academic_levels(id),
  cohort_context text,
  group_context text,
  candidate_status text not null default 'review_required'
    check (candidate_status in ('available', 'ambiguous', 'review_required', 'retired')),
  source_row_count integer not null default 0 check (source_row_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.student_name_candidate_records (
  candidate_id uuid not null references public.student_name_candidates(id) on delete cascade,
  grade_record_id uuid not null references public.grade_records(id) on delete cascade,
  link_status text not null default 'review_required'
    check (link_status in ('exact', 'review_required')),
  created_at timestamptz not null default now(),
  primary key (candidate_id, grade_record_id)
);

-- Application preferences only; no client-controlled role or identity column.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  locale text not null default 'en' check (locale in ('en', 'fr')),
  theme text not null default 'light' check (theme in ('light', 'dark', 'system')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profile_name_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  candidate_id uuid not null references public.student_name_candidates(id) on delete restrict,
  claim_status text not null default 'self_claimed_unverified'
    check (claim_status = 'self_claimed_unverified'),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table public.sync_runs (
  id uuid primary key default gen_random_uuid(),
  trigger_type text not null check (trigger_type in ('scheduled', 'manual', 'reconciliation')),
  status text not null check (status in ('running', 'success', 'partial', 'failed')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  files_seen integer not null default 0,
  files_added integer not null default 0,
  files_changed integer not null default 0,
  files_removed integer not null default 0,
  files_inaccessible integer not null default 0,
  parser_failures integer not null default 0,
  error_code text,
  safe_summary text
);

-- Document-level events only: no student names or marks.
create table public.document_events (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  event_type text not null
    check (event_type in ('document_added', 'document_updated', 'document_removed', 'document_access_lost', 'document_reindexed')),
  title_snapshot text not null,
  programme_family_id text references public.programme_families(id),
  level_label_snapshot text,
  subject_snapshot text,
  assessment_snapshot text,
  created_at timestamptz not null default now()
);

-- Generic message keys only: never a mark, name or identifier.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('document_activity', 'sync_status', 'account_notice')),
  message_key text not null,
  document_event_id uuid references public.document_events(id) on delete set null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  in_app_enabled boolean not null default true,
  browser_push_enabled boolean not null default false,
  programme_family_id text references public.programme_families(id),
  academic_level_id uuid references public.academic_levels(id),
  subject_normalized text,
  updated_at timestamptz not null default now()
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_secret text not null,
  status text not null default 'active'
    check (status in ('active', 'expired', 'unsubscribed', 'failed')),
  consented_at timestamptz not null default now(),
  last_used_at timestamptz,
  expires_at timestamptz
);

create table public.issue_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  category text not null
    check (category in ('broken_link', 'wrong_metadata', 'duplicate_document', 'unreadable_file', 'extraction_issue', 'possible_identity_issue', 'other')),
  document_id uuid references public.documents(id) on delete set null,
  page_number integer check (page_number is null or page_number > 0),
  description text not null check (char_length(description) between 5 and 2000),
  status text not null default 'open' check (status in ('open', 'in_review', 'resolved', 'rejected')),
  admin_resolution_note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create table public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  reason text,
  request_id text,
  created_at timestamptz not null default now()
);

-- Indexes
create index idx_documents_status on public.documents (status);
create index idx_documents_modified on public.documents (drive_modified_time desc);
create index idx_versions_document on public.document_versions (document_id, created_at desc);
create index idx_docmeta_programme_level on public.document_metadata (programme_family_id, academic_level_id);
create index idx_docmeta_subject on public.document_metadata (subject_normalized);
create index idx_docmeta_assessment on public.document_metadata (assessment_raw_label);
create index idx_grade_records_version on public.grade_records (document_version_id);
create index idx_grade_records_normalized_name
  on public.grade_records (normalized_full_name)
  where normalized_full_name is not null;
create index idx_candidates_normalized_name
  on public.student_name_candidates (normalized_full_name, programme_family_id);
create index idx_events_created on public.document_events (created_at desc);
create index idx_events_programme on public.document_events (programme_family_id, created_at desc);
create index idx_notifications_user on public.notifications (user_id, created_at desc);
create index idx_push_subscriptions_user on public.push_subscriptions (user_id);
create index idx_issue_reports_status on public.issue_reports (status, created_at desc);
create index idx_admin_audit_created on public.admin_audit_log (created_at desc);

create trigger documents_set_updated_at before update on public.documents
  for each row execute function public.mark_set_updated_at();
create trigger candidates_set_updated_at before update on public.student_name_candidates
  for each row execute function public.mark_set_updated_at();
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.mark_set_updated_at();
create trigger notification_preferences_set_updated_at before update on public.notification_preferences
  for each row execute function public.mark_set_updated_at();

-- Enable RLS on every table before adding any grants.
alter table public.programme_families enable row level security;
alter table public.academic_levels enable row level security;
alter table public.documents enable row level security;
alter table public.document_versions enable row level security;
alter table public.document_metadata enable row level security;
alter table public.grade_records enable row level security;
alter table public.student_name_candidates enable row level security;
alter table public.student_name_candidate_records enable row level security;
alter table public.profiles enable row level security;
alter table public.profile_name_claims enable row level security;
alter table public.sync_runs enable row level security;
alter table public.document_events enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.issue_reports enable row level security;
alter table public.admin_audit_log enable row level security;

-- Deny by default for all API roles.
revoke all on all tables in schema public from anon, authenticated;

-- Public document metadata (no student names or marks). resource_key_ref is withheld.
grant select on public.programme_families to anon, authenticated;
grant select on public.academic_levels to anon, authenticated;
grant select on public.document_versions to anon, authenticated;
grant select on public.document_metadata to anon, authenticated;
grant select on public.document_events to anon, authenticated;
grant select (
  id, drive_file_id, source_parent_id, source_folder_path, original_name,
  mime_type, drive_modified_time, drive_size_bytes, drive_md5_checksum,
  web_view_link, can_download, current_version_id, status,
  first_seen_at, last_seen_at, updated_at
) on public.documents to anon, authenticated;

create policy programme_families_public_read on public.programme_families
  for select to anon, authenticated using (true);
create policy academic_levels_public_read on public.academic_levels
  for select to anon, authenticated using (true);
create policy documents_public_read on public.documents
  for select to anon, authenticated using (true);
create policy document_versions_public_read on public.document_versions
  for select to anon, authenticated using (true);
create policy document_metadata_public_read on public.document_metadata
  for select to anon, authenticated using (true);
create policy document_events_public_read on public.document_events
  for select to anon, authenticated using (true);

-- Account-scoped tables: owner-only access, immutable status columns.
grant select (id, locale, theme, created_at, updated_at),
  insert (id, locale, theme),
  update (locale, theme, updated_at)
  on public.profiles to authenticated;

create policy profiles_select_own on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy profiles_insert_own on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles
  for update to authenticated using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

grant select (id, user_id, candidate_id, claim_status, created_at, revoked_at),
  insert (user_id, candidate_id),
  update (revoked_at)
  on public.profile_name_claims to authenticated;

create policy claims_select_own on public.profile_name_claims
  for select to authenticated using ((select auth.uid()) = user_id);
create policy claims_insert_own_unverified on public.profile_name_claims
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and claim_status = 'self_claimed_unverified'
    and revoked_at is null
  );
create policy claims_revoke_own on public.profile_name_claims
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and claim_status = 'self_claimed_unverified');

grant select, update (read_at) on public.notifications to authenticated;
create policy notifications_select_own on public.notifications
  for select to authenticated using ((select auth.uid()) = user_id);
create policy notifications_mark_read_own on public.notifications
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update on public.notification_preferences to authenticated;
create policy notification_preferences_own on public.notification_preferences
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.push_subscriptions to authenticated;
create policy push_subscriptions_own on public.push_subscriptions
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert on public.issue_reports to authenticated;
create policy issue_reports_select_own on public.issue_reports
  for select to authenticated using ((select auth.uid()) = user_id);
create policy issue_reports_insert_own on public.issue_reports
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'open'
    and admin_resolution_note is null
  );

-- grade_records, student_name_candidates, student_name_candidate_records,
-- sync_runs and admin_audit_log intentionally have NO anon/authenticated grants
-- and NO client policies. They are reachable only through server routes or the
-- server-only secret key.

insert into public.programme_families (id, label_en, label_fr) values
  ('preparatory', 'Preparatory Cycle', 'Cycle préparatoire'),
  ('licence', 'Licence', 'Licence'),
  ('engineering', 'Engineering Cycle', 'Cycle ingénieur'),
  ('master', 'Master', 'Master');

comment on table public.grade_records is
  'Source-scoped grade rows with raw notation. No client SELECT; no CIN or matricule column.';
comment on table public.profile_name_claims is
  'Self-claimed, unverified candidate association. Multiple accounts may claim the same candidate.';

commit;
