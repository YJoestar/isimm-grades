-- M-ARK / ISIMM Results — user-scoped profile analytics RPC
--
-- Replaces the service-role grade read on /account with an RLS-safe,
-- auth.uid()-scoped SECURITY DEFINER function. No client-supplied candidate or
-- user ID is accepted; the sole identity source is the caller's active
-- self_claimed_unverified name claim.
--
-- Restricted tables (grade_records, student_name_candidate_records, documents,
-- document_versions, document_metadata) remain off anon/authenticated grants
-- with no client policies. Only this narrow read function is exposed.
--
-- The result set carries exact raw notations, provenance and safe context only.
-- All analytical transformations live in the pure TS layer.

begin;

create or replace function public.get_my_profile_analytics()
returns table (
  candidate_id uuid,
  display_name text,
  programme_family_id text,
  level_label text,
  cohort_context text,
  group_context text,
  claim_status text,
  selected_at timestamptz,
  dataset_updated_at timestamptz,
  grade_record_id uuid,
  document_version_id uuid,
  document_id uuid,
  document_title text,
  web_view_link text,
  content_sha256 text,
  page_number integer,
  source_row_number integer,
  grade_raw_text text,
  grade_value_kind text,
  grade_decimal numeric,
  review_status text,
  grade_created_at timestamptz,
  programme_metadata_id text,
  pdf_declared_semester text,
  subject_raw_text text,
  subject_normalized text,
  assessment_raw_label text,
  date_raw_text text,
  parsed_date date,
  metadata_status text,
  source_relative_path text,
  drive_modified_time timestamptz,
  first_seen_at timestamptz,
  processed_at timestamptz
)
language sql
security definer
set search_path = ''
stable
as $$
  with active_claim as (
    select
      pc.user_id,
      pc.candidate_id,
      pc.claim_status,
      pc.created_at as selected_at
    from public.profile_name_claims pc
    where pc.user_id = (select auth.uid())
      and pc.revoked_at is null
    order by pc.created_at desc, pc.id desc
    limit 1
  )
  select
    c.id,
    c.display_name,
    c.programme_family_id,
    al.raw_label,
    c.cohort_context,
    c.group_context,
    ac.claim_status,
    ac.selected_at,
    (
      select pg_catalog.max(pg_catalog.greatest(
        d.first_seen_at,
        d.drive_modified_time,
        dv.processed_at,
        gr.created_at
      ))
      from public.student_name_candidate_records sncr
      join public.grade_records gr on gr.id = sncr.grade_record_id
      join public.document_versions dv on dv.id = gr.document_version_id
      join public.documents d on d.id = dv.document_id
      where sncr.candidate_id = c.id
    ),
    gr.id,
    dv.id,
    d.id,
    d.original_name,
    d.web_view_link,
    dv.content_sha256,
    gr.page_number,
    gr.source_row_number,
    gr.grade_raw_text,
    gr.grade_value_kind,
    gr.grade_decimal,
    gr.review_status,
    gr.created_at,
    dm.programme_family_id,
    dm.pdf_declared_semester,
    dm.subject_raw_text,
    dm.subject_normalized,
    dm.assessment_raw_label,
    dm.date_raw_text,
    dm.parsed_date,
    dm.metadata_status,
    dm.provenance ->> 'relative_path',
    d.drive_modified_time,
    d.first_seen_at,
    dv.processed_at
  from active_claim ac
  join public.student_name_candidates c on c.id = ac.candidate_id
  left join public.academic_levels al on al.id = c.academic_level_id
  left join public.student_name_candidate_records sncr on sncr.candidate_id = c.id
  left join public.grade_records gr on gr.id = sncr.grade_record_id
  left join public.document_versions dv on dv.id = gr.document_version_id
  left join public.documents d on d.id = dv.document_id
  left join public.document_metadata dm on dm.document_version_id = dv.id
  order by gr.created_at desc nulls last, d.original_name nulls last, gr.page_number nulls last, gr.source_row_number nulls last, gr.id nulls last
  limit 400;
$$;

revoke all on function public.get_my_profile_analytics() from public, anon;
grant execute on function public.get_my_profile_analytics() to authenticated;

comment on function public.get_my_profile_analytics() is
  'Returns the active auth.uid() name claim and its exact published grade records with provenance. Takes no arguments; never exposes other candidates.';

commit;
