-- LEGACY SQLITE/D1 REFERENCE ONLY. DO NOT APPLY TO SUPABASE POSTGRESQL.
-- The owner selected Supabase + Vercel and name-based self-claimed accounts.
-- Implement production schema through Supabase/Postgres migrations following
-- docs/DATA_MODEL.md, docs/NAME_BASED_ACCOUNT_LINKING.md and
-- docs/SUPABASE_VERCEL_SETUP.md. This file is retained only as an earlier local
-- prototype/reference and is not schema-authoritative.

-- ISIMM Grades starter schema for SQLite / Cloudflare D1.
-- This is a logical starter, not approval to store production personal data in D1.
-- Run only after the hosting/data-location and legal gate in docs/SECURITY_PRIVACY_TUNISIA.md.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS programme_families (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  label_en TEXT NOT NULL,
  label_fr TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS academic_levels (
  id TEXT PRIMARY KEY,
  programme_family_id TEXT NOT NULL REFERENCES programme_families(id),
  raw_label TEXT NOT NULL,
  normalized_slug TEXT,
  confirmation_status TEXT NOT NULL DEFAULT 'unconfirmed'
    CHECK (confirmation_status IN ('unconfirmed','admin_confirmed','source_declared')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(programme_family_id, raw_label)
);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  drive_file_id TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  source_parent_id TEXT,
  source_folder_path TEXT,
  drive_modified_time TEXT,
  drive_size_bytes INTEGER,
  drive_md5_checksum TEXT,
  web_view_link TEXT,
  resource_key_ref TEXT,
  can_download INTEGER CHECK (can_download IN (0,1) OR can_download IS NULL),
  current_version_id TEXT REFERENCES document_versions(id),
  status TEXT NOT NULL DEFAULT 'discovered'
    CHECK (status IN ('discovered','active','unsupported','inaccessible','removed','review_required')),
  first_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS document_versions (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  content_sha256 TEXT NOT NULL,
  byte_size INTEGER,
  page_count INTEGER,
  parser_name TEXT,
  parser_version TEXT,
  parser_profile TEXT,
  extraction_status TEXT NOT NULL DEFAULT 'not_started'
    CHECK (extraction_status IN ('not_started','processing','succeeded','partial','failed','not_allowed')),
  review_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (review_status IN ('pending','needs_review','approved','rejected')),
  processed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(document_id, content_sha256)
);

CREATE TABLE IF NOT EXISTS document_metadata (
  id TEXT PRIMARY KEY,
  document_version_id TEXT NOT NULL UNIQUE REFERENCES document_versions(id) ON DELETE CASCADE,
  programme_family_id TEXT REFERENCES programme_families(id),
  academic_level_id TEXT REFERENCES academic_levels(id),
  programme_raw_text TEXT,
  level_raw_text TEXT,
  pdf_declared_semester TEXT,
  drive_folder_semester TEXT,
  subject_raw_text TEXT,
  subject_normalized TEXT,
  assessment_raw_label TEXT,
  teacher_raw_text TEXT,
  date_raw_text TEXT,
  parsed_date TEXT,
  metadata_status TEXT NOT NULL DEFAULT 'needs_review'
    CHECK (metadata_status IN ('needs_review','approved','partial','rejected')),
  provenance_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- IMPORTANT: source-scoped rows only. No student master table, no name field, no CIN field.
-- Enable/ingest this table only after the exact-lookup privacy/hosting gate is passed.
CREATE TABLE IF NOT EXISTS grade_records (
  id TEXT PRIMARY KEY,
  document_version_id TEXT NOT NULL REFERENCES document_versions(id) ON DELETE CASCADE,
  page_number INTEGER NOT NULL CHECK (page_number > 0),
  source_row_number INTEGER NOT NULL CHECK (source_row_number > 0),
  matricule_text TEXT NOT NULL,
  grade_raw_text TEXT,
  grade_value_kind TEXT NOT NULL
    CHECK (grade_value_kind IN ('numeric','absence','blank','dash','not_applicable','unparsed')),
  parser_confidence REAL CHECK (parser_confidence IS NULL OR (parser_confidence >= 0 AND parser_confidence <= 1)),
  review_status TEXT NOT NULL DEFAULT 'needs_review'
    CHECK (review_status IN ('needs_review','approved','rejected')),
  source_row_fingerprint TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(document_version_id, page_number, source_row_number)
);

CREATE TABLE IF NOT EXISTS sync_runs (
  id TEXT PRIMARY KEY,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('scheduled','manual','reconciliation')),
  status TEXT NOT NULL CHECK (status IN ('running','success','partial','failed')),
  started_at TEXT NOT NULL,
  completed_at TEXT,
  files_seen INTEGER NOT NULL DEFAULT 0,
  files_added INTEGER NOT NULL DEFAULT 0,
  files_changed INTEGER NOT NULL DEFAULT 0,
  files_removed INTEGER NOT NULL DEFAULT 0,
  files_inaccessible INTEGER NOT NULL DEFAULT 0,
  parser_failures INTEGER NOT NULL DEFAULT 0,
  error_code TEXT,
  safe_summary TEXT
);

CREATE TABLE IF NOT EXISTS document_events (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES documents(id),
  event_type TEXT NOT NULL CHECK (event_type IN ('document_added','document_updated','document_removed','document_access_lost','document_reindexed')),
  title_snapshot TEXT NOT NULL,
  programme_family_id TEXT REFERENCES programme_families(id),
  level_label_snapshot TEXT,
  subject_snapshot TEXT,
  assessment_snapshot TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS issue_reports (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('broken_link','wrong_metadata','duplicate_document','unreadable_file','extraction_issue','possible_identity_issue','other')),
  document_id TEXT REFERENCES documents(id),
  page_number INTEGER,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_review','resolved','rejected')),
  admin_resolution_note TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  resolved_at TEXT
);

-- This table stores endpoint tokens. Keep disabled until data-location/privacy review is approved.
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id TEXT PRIMARY KEY,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth_secret TEXT NOT NULL,
  topics_json TEXT NOT NULL DEFAULT '[]',
  consented_at TEXT NOT NULL,
  last_used_at TEXT,
  expires_at TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','expired','unsubscribed','failed'))
);

CREATE TABLE IF NOT EXISTS admin_audit_log (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  reason TEXT,
  request_id TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_documents_status ON documents(status);
CREATE INDEX IF NOT EXISTS idx_documents_modified ON documents(drive_modified_time);
CREATE INDEX IF NOT EXISTS idx_docmeta_programme_level ON document_metadata(programme_family_id, academic_level_id);
CREATE INDEX IF NOT EXISTS idx_docmeta_subject ON document_metadata(subject_normalized);
CREATE INDEX IF NOT EXISTS idx_docmeta_assessment ON document_metadata(assessment_raw_label);
CREATE INDEX IF NOT EXISTS idx_versions_document ON document_versions(document_id, created_at);
CREATE INDEX IF NOT EXISTS idx_grade_records_exact_identifier ON grade_records(matricule_text, review_status);
CREATE INDEX IF NOT EXISTS idx_grade_records_version ON grade_records(document_version_id);
CREATE INDEX IF NOT EXISTS idx_events_created ON document_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_programme ON document_events(programme_family_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_issue_reports_status ON issue_reports(status, created_at DESC);

INSERT OR IGNORE INTO programme_families(id, slug, label_en, label_fr) VALUES
  ('pf-preparatory','preparatory','Preparatory Cycle','Cycle préparatoire'),
  ('pf-licence','licence','Licence','Licence'),
  ('pf-engineering','engineering','Engineering Cycle','Cycle ingénieur'),
  ('pf-master','master','Master','Master');
