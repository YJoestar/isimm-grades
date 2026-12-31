import 'server-only';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import { academicClassLabel } from './classes';

export interface DocumentGradeStats {
  count: number; average: number; median: number; q1: number; q3: number; lowest: number; highest: number;
}
export interface DocumentClassStats extends DocumentGradeStats { label: string }
export interface DocumentAnalytics {
  status: 'ready' | 'unavailable' | 'not_found' | 'not_indexed' | 'no_approved';
  summary: DocumentGradeStats | null;
  belowTen: number;
  bands: Array<{ label: string; count: number }>;
  classes: DocumentClassStats[];
}
interface CandidateContext { cohort_context: string | null; group_context: string | null; programme_family_id: string | null }
interface CandidateLink { grade_record_id: string; candidate: CandidateContext & { candidate_status: string } }

function summarize(values: number[]): DocumentGradeStats {
  const sorted = [...values].sort((a, b) => a - b);
  const percentile = (p: number) => {
    const position = (sorted.length - 1) * p;
    const lower = Math.floor(position);
    const upper = Math.ceil(position);
    return lower === upper ? sorted[lower] : sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
  };
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
  return {
    count: sorted.length,
    average: sorted.reduce((sum, value) => sum + value, 0) / sorted.length,
    median,
    q1: percentile(0.25),
    q3: percentile(0.75),
    lowest: sorted[0],
    highest: sorted[sorted.length - 1],
  };
}
const bands = [
  { label: '< 0', matches: (value: number) => value < 0 },
  { label: '0-4.9', matches: (value: number) => value >= 0 && value < 5 },
  { label: '5-9.9', matches: (value: number) => value >= 5 && value < 10 },
  { label: '10-11.9', matches: (value: number) => value >= 10 && value < 12 },
  { label: '12-13.9', matches: (value: number) => value >= 12 && value < 14 },
  { label: '14-15.9', matches: (value: number) => value >= 14 && value < 16 },
  { label: '16-17.9', matches: (value: number) => value >= 16 && value < 18 },
  { label: '18+', matches: (value: number) => value >= 18 },
];
const unavailable = (status: DocumentAnalytics['status']): DocumentAnalytics => ({ status, summary: null, belowTen: 0, bands: [], classes: [] });

export async function getDocumentAnalytics(documentId: string): Promise<DocumentAnalytics> {
  const db = createServiceRoleClient();
  if (!db) return unavailable('unavailable');
  const { data: document, error: documentError } = await db.from('documents')
    .select('current_version_id').eq('id', documentId).maybeSingle();
  if (documentError) {
    console.error('Document analytics lookup failed', documentError.message);
    return unavailable('unavailable');
  }
  if (!document) return unavailable('not_found');
  if (!document.current_version_id) return unavailable('not_indexed');

  const grades: Array<{ id: string; grade_decimal: number | null }> = [];
  for (let start = 0; ; start += 1000) {
    const { data, error } = await db.from('grade_records')
      .select('id,grade_decimal').eq('document_version_id', document.current_version_id)
      .eq('grade_value_kind', 'numeric').eq('review_status', 'approved').range(start, start + 999);
    if (error || !data) {
      console.error('Document grade query failed', error?.message ?? 'no data');
      return unavailable('unavailable');
    }
    grades.push(...data);
    if (data.length < 1000) break;
  }
  if (grades.length === 0) return { ...unavailable('no_approved'), summary: null };

  const labelsByGrade = new Map<string, Set<string>>();
  for (let start = 0; start < grades.length; start += 500) {
    const ids = grades.slice(start, start + 500).map((grade) => grade.id);
    const { data, error } = await db.from('student_name_candidate_records')
      .select('grade_record_id,candidate:student_name_candidates!inner(cohort_context,group_context,programme_family_id,candidate_status)')
      .in('grade_record_id', ids).eq('candidate.candidate_status', 'available');
    if (error || !data) {
      console.error('Document class mapping query failed', error?.message ?? 'no data');
      return unavailable('unavailable');
    }
    for (const link of data as unknown as CandidateLink[]) {
      const labels = labelsByGrade.get(link.grade_record_id) ?? new Set<string>();
      labels.add(academicClassLabel(link.candidate));
      labelsByGrade.set(link.grade_record_id, labels);
    }
  }

  const values = grades.map((grade) => grade.grade_decimal).filter((value): value is number => value !== null);
  const byClass = new Map<string, number[]>();
  for (const grade of grades) {
    if (grade.grade_decimal === null) continue;
    const labels = labelsByGrade.get(grade.id);
    const label = !labels || labels.size === 0 ? 'Class not assigned' : labels.size === 1 ? [...labels][0] : 'Class context ambiguous';
    const classValues = byClass.get(label) ?? [];
    classValues.push(grade.grade_decimal);
    byClass.set(label, classValues);
  }
  return {
    status: 'ready',
    summary: values.length ? summarize(values) : null,
    belowTen: values.filter((value) => value < 10).length,
    bands: bands.map((band) => ({ label: band.label, count: values.filter(band.matches).length })),
    classes: [...byClass.entries()].map(([label, classValues]) => ({ label, ...summarize(classValues) }))
      .sort((a, b) => b.average - a.average || b.count - a.count),
  };
}
