import 'server-only';

import { createServiceRoleClient } from '@/lib/supabase/admin';

export type GradeKind = 'numeric' | 'absence' | 'pending' | 'unavailable' | 'other';

export interface ProfileGradeRecord {
  id: string;
  documentTitle: string;
  gradeLabel: string;
  gradeValue: number | null;
  kind: GradeKind;
  reviewStatus: string;
}

export interface ProfileGradesDashboardData {
  status: 'ready' | 'unavailable';
  candidateId: string;
  totalRecords: number;
  numericCount: number;
  average: number | null;
  median: number | null;
  highest: number | null;
  lowest: number | null;
  passCount: number;
  failCount: number;
  absenceCount: number;
  records: ProfileGradeRecord[];
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function kindOf(raw: string, valueKind: string | null, decimal: number | null): GradeKind {
  if (valueKind === 'numeric' && typeof decimal === 'number') return 'numeric';
  if (valueKind === 'absence') return 'absence';
  const t = raw.trim().toUpperCase();
  if (t === 'ABS' || t === 'ABSENT') return 'absence';
  if (t === 'DISP' || t === 'DISPENSE' || t === 'DISPENSÉ') return 'pending';
  if (t === '' || t === '-') return 'unavailable';
  if (typeof decimal === 'number') return 'numeric';
  return 'other';
}

export async function getProfileGradesDashboard(candidateId: string): Promise<ProfileGradesDashboardData> {
  const empty: ProfileGradesDashboardData = {
    status: 'unavailable', candidateId, totalRecords: 0, numericCount: 0,
    average: null, median: null, highest: null, lowest: null,
    passCount: 0, failCount: 0, absenceCount: 0, records: [],
  };

  const admin = createServiceRoleClient();
  if (!admin) return empty;

  const { data: links, error: linksError } = await admin
    .from('student_name_candidate_records')
    .select('grade_record_id, link_status')
    .eq('candidate_id', candidateId)
    .limit(200);
  if (linksError || !links) return empty;

  const ids = links.map((l) => l.grade_record_id).filter((id): id is string => typeof id === 'string');
  if (ids.length === 0) {
    return { ...empty, status: 'ready' };
  }

  const { data: grades, error: gradesError } = await admin
    .from('grade_records')
    .select('id, grade_decimal, grade_raw_text, grade_value_kind, review_status, page_number, source_row_number, document_version_id')
    .in('id', ids)
    .limit(200);
  if (gradesError || !grades) return empty;

  const versionIds = [...new Set(grades.map((g) => g.document_version_id).filter((v): v is string => typeof v === 'string'))];
  const versionsById = new Map<string, { document_id: string }>();
  if (versionIds.length > 0) {
    const { data: versions } = await admin
      .from('document_versions')
      .select('id, document_id')
      .in('id', versionIds);
    for (const v of versions ?? []) {
      if (v && typeof v.id === 'string' && typeof v.document_id === 'string') {
        versionsById.set(v.id, { document_id: v.document_id });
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
    const documentTitle = version ? (docsById.get(version.document_id) ?? 'Document') : 'Document';
    const decimal = typeof g.grade_decimal === 'number' ? g.grade_decimal : null;
    const raw = String(g.grade_raw_text ?? '');
    const kind = kindOf(raw, typeof g.grade_value_kind === 'string' ? g.grade_value_kind : null, decimal);
    return {
      id: String(g.id),
      documentTitle,
      gradeLabel: raw || (decimal !== null ? String(decimal) : '—'),
      gradeValue: decimal,
      kind,
      reviewStatus: String(g.review_status ?? ''),
    };
  }).sort((a, b) => a.documentTitle.localeCompare(b.documentTitle, undefined, { sensitivity: 'base' }));

  const numeric = records.map((r) => r.gradeValue).filter((v): v is number => typeof v === 'number');
  const avg = numeric.length ? round2(numeric.reduce((s, v) => s + v, 0) / numeric.length) : null;
  const passCount = numeric.filter((v) => v >= 10).length;
  const failCount = numeric.filter((v) => v < 10).length;
  const absenceCount = records.filter((r) => r.kind === 'absence').length;

  return {
    status: 'ready',
    candidateId,
    totalRecords: records.length,
    numericCount: numeric.length,
    average: avg,
    median: median(numeric),
    highest: numeric.length ? Math.max(...numeric) : null,
    lowest: numeric.length ? Math.min(...numeric) : null,
    passCount,
    failCount,
    absenceCount,
    records,
  };
}
