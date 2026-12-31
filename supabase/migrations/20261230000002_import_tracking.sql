-- M-ARK / ISIMM Results — import tracking tables
-- Tracks local archive ingestion batches and per-file processing status.
-- Source of truth: docs/DATA_MODEL.md, docs/LOCAL_INGESTION_SIMULATION.md.
--
-- Security model: RLS enabled on every table, broad anon/authenticated grants
-- revoked by default. Import records are reachable only through server routes
-- using the server-only service-role key. No student names, marks, CIN or
-- matricule are stored in these tables.

begin;

create table public.import_batches (
  id uuid primary key default gen_random_uuid(),
  trigger_type text not null check (trigger_type in ('manual', 'scheduled', 'reconciliation')),
  import_mode text not null check (import_mode in ('dry_run', 'names_only', 'full')),
  environment text not null check (environment in ('local', 'test', 'production')),
  status text not null check (status in ('running', 'completed', 'failed', 'partial')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  files_discovered integer not null default 0,
  files_processed integer not null default 0,
  files_failed integer not null default 0,
  files_skipped integer not null default 0,
  names_extracted integer not null default 0,
  names_imported integer not null default 0,
  duplicates_detected integer not null default 0,
  grade_records_imported integer not null default 0,
  error_code text,
  safe_summary text,
  created_at timestamptz not null default now()
);

create table public.import_file_records (
  id uuid primary key default gen_random_uuid(),
  import_batch_id uuid not null references public.import_batches(id) on delete cascade,
  document_id uuid references public.documents(id) on delete set null,
  source_path text not null,
  source_filename text not null,
  content_sha256 text check (content_sha256 ~ '^[0-9a-f]{64}$'),
  byte_size bigint,
  page_count integer,
  status text not null check (status in ('discovered', 'validated', 'extracted', 'parsed', 'imported', 'failed', 'skipped', 'review_required')),
  extraction_status text not null default 'not_started' check (extraction_status in ('not_started', 'processing', 'succeeded', 'partial', 'failed', 'not_allowed')),
  names_extracted integer not null default 0,
  grade_rows_extracted integer not null default 0,
  warnings_count integer not null default 0,
  errors_count integer not null default 0,
  processing_started_at timestamptz,
  processing_completed_at timestamptz,
  error_message text,
  warning_details jsonb not null default '{}'::jsonb,
  error_details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.import_batches enable row level security;
alter table public.import_file_records enable row level security;

revoke all on all tables in schema public from anon, authenticated;

-- No client policies on import tables: server-only access via service role.
-- Authenticated users cannot directly SELECT import_batches or import_file_records.

create index idx_import_batches_created on public.import_batches (created_at desc);
create index idx_import_file_records_batch on public.import_file_records (import_batch_id, created_at);
create index idx_import_file_records_status on public.import_file_records (status);
create index idx_import_file_records_sha on public.import_file_records (content_sha256);

comment on table public.import_batches is 'Import batch runs: dry-run, names-only, full local import. Operational metrics only, no student PII.';
comment on table public.import_file_records is 'Per-file processing status within an import batch. No student names or marks stored here.';

commit;
