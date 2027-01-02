import 'server-only';

import { createServiceRoleClient } from '@/lib/supabase/admin';

export type GradeKind = 'numeric' | 'absence' | 'blank' | 'dash' | 'pending' | 'unavailable' | 'other';

export interface ProfileGradeRecord {
  id: string;
  documentTitle: string;
  subject: string;
  assessment: string;
  dateRaw: string | null;
  dateValue: string | null;
  gradeLabel: string;
  gradeValue: number | null;
  kind: GradeKind;
}

export interface ProfileGradesDashboardData {
  status: 'ready' | 'unavailable';
  candidateId: string;
  totalRecords: number;
  numericCount: number;
  absenceCount: number;
  blankCount: number;
  dashCount: number;
  otherCount: number;
  subjects: string[];
  records: ProfileGradeRecord[];
}

function kindOf(raw: string, valueKind: string | null, decimal: number | null): GradeKind {
  if (valueKind === 'numeric' && typeof decimal === 'number') return 'numeric';
  if (valueKind === 'absence') return 'absence';
  const t = raw.trim().toUpperCase();
  if (t === 'ABS' || t === 'ABSENT' || t === 'AB.') return 'absence';
  if (t === '') return 'blank';
  if (t === '-' || t === '–' || t === '—' || t === '×') return 'dash';
  if (t === 'DISP' || t === 'DISPENSE' || t === 'DISPENSÉ') return 'pending';
  if (typeof decimal === 'number') return 'numeric';
  return 'other';
}

export async function getProfileGradesDashboard(candidateId: string): Promise<ProfileGradesDashboardData> {
  const empty: ProfileGradesDashboardData = {
    status: 'unavailable', candidateId, totalRecords: 0,
    numericCount: 0, absenceCount: 0, blankCount: 0, dashCount: 0, otherCount: 0,
    subjects: [], records: [],
  };

  const admin = createServiceRoleClient();
  if (!admin) return empty;

  const { data: links, error: linksError } = await admin
    .from('student_name_candidate_records')
    .select('grade_record_id, link_status')
    .eq('candidate_id', candidateId)
    .limit(2000);
  if (linksError || !links) return empty;

  const ids = links.map((l) => l.grade_record_id).filter((id): id is string => typeof id === 'string');
  if (ids.length === 0) return { ...empty, status: 'ready' };

  const { data: grades, error: gradesError } = await admin
    .from('grade_records')
    .select('id, grade_decimal, grade_raw_text, grade_value_kind, page_number, source_row_number, document_version_id')
    .in('id', ids)
    .limit(2000);
  if (gradesError || !grades) return empty;

  const versionIds = [...new Set(grades.map((g) => g.document_version_id).filter((v): v is string => typeof v === 'string'))];
  const versionsById = new Map<string, { document_id: string; metadata: { subject_raw_text: string | null; assessment_raw_label: string | null; date_raw_text: string | null; parsed_date: string | null } | null }>();
  if (versionIds.length > 0) {
    const { data: versions } = await admin
      .from('document_versions')
      .select('id, document_id')
      .in('id', versionIds);
    const metadata = await admin
      .from('document_metadata')
      .select('document_version_id, subject_raw_text, assessment_raw_label, date_raw_text, parsed_date')
      .in('document_version_id', versionIds);
    const metaById = new Map((metadata.data ?? []).map((m) => [m.document_version_id, m]));
    for (const v of versions ?? []) {
      if (v && typeof v.id === 'string' && typeof v.document_id === 'string') {
        versionsById.set(v.id, {
          document_id: v.document_id,
          metadata: metaById.get(v.id) ?? null,
        });
      }
    }
  }

  const docIds = [...new Set([...versionsById.values()].map((v) => v.document_id))];
  const docsById = new Map<string, string>();
  if (docIds.length > 0) {
    const { data: docs } = await admin
      .from('documents')
      .select('id, original_name')
      .in('id', docIds);
    for (const d of docs ?? []) {
      if (d && typeof d.id === 'string') docsById.set(d.id, String(d.original_name ?? 'Document'));
    }
  }

  const records: ProfileGradeRecord[] = grades.map((g) => {
    const version = typeof g.document_version_id === 'string' ? versionsById.get(g.document_version_id) : undefined;
    const meta = version?.metadata;
    const decimal = typeof g.grade_decimal === 'number' ? g.grade_decimal : null;
    const raw = String(g.grade_raw_text ?? '');
    return {
      id: String(g.id),
      documentTitle: version ? (docsById.get(version.document_id) ?? 'Document') : 'Document',
      subject: meta?.subject_raw_text ?? '—',
      assessment: meta?.assessment_raw_label ?? '—',
      dateRaw: meta?.date_raw_text ?? null,
      dateValue: meta?.parsed_date ?? null,
      gradeLabel: raw || (decimal !== null ? String(decimal) : '—'),
      gradeValue: decimal,
      kind: kindOf(raw, typeof g.grade_value_kind === 'string' ? g.grade_value_kind : null, decimal),
    };
  }).sort((a, b) => {
    const dateOrder = (a.dateValue ?? '9999') .localeCompare(b.dateValue ?? '9999');
    if (dateOrder !== 0) return dateOrder;
    return a.documentTitle.localeCompare(b.documentTitle);
  });

  const numeric = records.map((r) => r.gradeValue).filter((v): v is number => typeof v === 'number');
  const subjects = [...new Set(records.map((r) => r.subject).filter((s) => s && s !== '—'))].sort((a, b) => a.localeCompare(b));

  return {
    status: 'ready',
    candidateId,
    totalRecords: records.length,
    numericCount: numeric.length,
    absenceCount: records.filter((r) => r.kind === 'absence').length,
    blankCount: records.filter((r) => r.kind === 'blank').length,
    dashCount: records.filter((r) => r.kind === 'dash').length,
    otherCount: records.filter((r) => !['numeric', 'absence', 'blank', 'dash'].includes(r.kind)).length,
    subjects,
    records,
  };
}
