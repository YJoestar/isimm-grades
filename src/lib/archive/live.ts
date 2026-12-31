import 'server-only';

import { createServiceRoleClient } from '@/lib/supabase/admin';
import type { ArchiveDocument, CoreProgrammeFamily, DocumentStatus, ProvenanceField } from '@/data/archive';

type LiveDocumentRow = {
  id: string;
  drive_file_id: string;
  source_folder_path: string | null;
  original_name: string;
  web_view_link: string | null;
  can_download: boolean | null;
  status: string;
  document_versions: {
    content_sha256: string | null;
    page_count: number | null;
    processed_at: string | null;
    document_metadata: {
      programme_family_id: string | null;
      subject_raw_text: string | null;
      assessment_raw_label: string | null;
      pdf_declared_semester: string | null;
    } | null;
  } | null;
};

function familyFor(value: string | null, path: string): CoreProgrammeFamily | 'other' {
  if (value === 'preparatory' || value === 'licence' || value === 'engineering' || value === 'master') return value;
  if (/cycle preparatoire/i.test(path)) return 'preparatory';
  if (/cycle ingenieur/i.test(path)) return 'engineering';
  if (/mastere/i.test(path)) return 'master';
  if (/licence/i.test(path)) return 'licence';
  return 'other';
}

function docStatus(value: string): DocumentStatus {
  if (value === 'review_required' || value === 'inaccessible' || value === 'removed' || value === 'unsupported') return value;
  return 'active';
}

const fromFolder = <T,>(value: T | null): ProvenanceField<T> => ({ value, provenance: value ? 'folder_path' : 'unknown' });
const fromPdf = <T,>(value: T | null): ProvenanceField<T> => ({ value, provenance: value ? 'pdf_text' : 'unknown' });
const unknown = <T,>(): ProvenanceField<T> => ({ value: null, provenance: 'unknown' });

function mapDocument(row: LiveDocumentRow): ArchiveDocument {
  const path = row.source_folder_path?.replace(/\\/g, '/') ?? '';
  const parts = path.split('/').filter(Boolean);
  const parentFolder = parts.length > 1 ? parts.at(-2)! : null;
  const version = row.document_versions;
  const metadata = version?.document_metadata ?? null;
  const sourceUrl = row.web_view_link ?? (row.drive_file_id ? `https://drive.google.com/file/d/${row.drive_file_id}/view` : null);
  return {
    id: row.id,
    fileName: row.original_name,
    sourceUrl,
    sourceRecordUrl: `/documents/${row.id}`,
    sourceAvailable: Boolean(sourceUrl),
    driveFolderPath: path,
    programmeFamily: fromFolder(familyFor(metadata?.programme_family_id ?? null, path)),
    level: fromFolder(parentFolder),
    academicYear: unknown(),
    declaredSemester: fromPdf(metadata?.pdf_declared_semester ?? null),
    folderSemester: fromFolder(parts[0] ?? null),
    subject: fromPdf(metadata?.subject_raw_text ?? null),
    assessment: fromPdf(metadata?.assessment_raw_label ?? null),
    teacher: unknown(),
    documentDate: unknown(),
    versionHash: version?.content_sha256 ?? 'Drive source',
    pageCount: version?.page_count ?? 0,
    lastIndexedAt: version?.processed_at ?? null,
    status: docStatus(row.status),
    rows: [],
    synthetic: false,
  };
}

export async function getLiveArchiveDocuments(): Promise<ArchiveDocument[]> {
  const db = createServiceRoleClient();
  if (!db) return [];
  const { data, error } = await db.from('documents')
    .select(`
      id, drive_file_id, source_folder_path, original_name, web_view_link, can_download, status,
      document_versions!documents_current_version_fk (
        content_sha256, page_count, processed_at,
        document_metadata (programme_family_id, subject_raw_text, assessment_raw_label, pdf_declared_semester)
      )
    `)
    .in('status', ['active', 'review_required'])
    .order('source_folder_path')
    .limit(500);
  if (error || !data) {
    console.error('Live document archive query failed', error?.message ?? 'no data');
    return [];
  }
  return (data as unknown as LiveDocumentRow[]).map(mapDocument);
}

export async function getLiveArchiveDocument(id: string): Promise<ArchiveDocument | null> {
  const documents = await getLiveArchiveDocuments();
  return documents.find((document) => document.id === id) ?? null;
}
