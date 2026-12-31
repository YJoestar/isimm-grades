import 'server-only';
import { createServiceRoleClient } from '@/lib/supabase/admin';

export interface GradeBand { label: string; count: number }
export interface GradeSummary {
  count: number; average: number; median: number; q1: number; q3: number;
  standardDeviation: number; highest: number; lowest: number;
}
export interface SubjectAssessmentStats extends GradeSummary {
  subject: string; normalizedSubject: string; assessment: string; semester: string;
}
export interface ClassGradeStats {
  label: string; cohort: string; speciality: string | null; count: number;
  average: number; median: number; q1: number; q3: number; standardDeviation: number;
  highest: number; lowest: number; bands: GradeBand[]; subjects: SubjectAssessmentStats[];
}
export interface ClassAnalytics {
  status: 'ready' | 'unavailable'; documents: number; gradeRows: number;
  numericEntries: number; classes: ClassGradeStats[];
}
interface GradeLinkRow {
  candidate: { cohort_context: string | null; group_context: string | null; programme_family_id: string | null; candidate_status: string };
  grade: {
    grade_decimal: number | null; grade_value_kind: string; review_status: string;
    document_versions: {
      document_metadata: {
        subject_raw_text: string | null;
        subject_normalized: string | null;
        assessment_raw_label: string | null;
        pdf_declared_semester: string | null;
      } | null;
    } | null;
  };
}
const BAND_DEFINITIONS = [
  { label: '< 0', matches: (n: number) => n < 0 },
  { label: '0-4.9', matches: (n: number) => n >= 0 && n < 5 },
  { label: '5-9.9', matches: (n: number) => n >= 5 && n < 10 },
  { label: '10-11.9', matches: (n: number) => n >= 10 && n < 12 },
  { label: '12-13.9', matches: (n: number) => n >= 12 && n < 14 },
  { label: '14-15.9', matches: (n: number) => n >= 14 && n < 16 },
  { label: '16-17.9', matches: (n: number) => n >= 16 && n < 18 },
  { label: '18+', matches: (n: number) => n >= 18 },
];
export function academicClassLabel(context: { cohort_context: string | null; group_context: string | null; programme_family_id: string | null }): string {
  const cohort = context.cohort_context ?? 'Unknown class';
  if (/^(MP|MR)/i.test(cohort) || context.programme_family_id !== 'engineering') return cohort;
  const tokens = (context.group_context ?? '').split(';').map((part) => part.trim().toUpperCase());
  let speciality: string | null = null;
  if (tokens.includes('GL') && tokens.includes('INFO')) return `${cohort} / GL+INFO`;
  if (tokens.includes('GL')) speciality = 'GL';
  else if (tokens.some((part) => ['MIC', 'MICR', 'ELEC'].includes(part))) speciality = 'MIC';
  else if (tokens.includes('INFO')) speciality = 'INFO';
  return speciality ? `${cohort} / ${speciality}` : cohort;
}
function getMedian(sorted: number[]): number {
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}
function quantile(sorted: number[], p: number): number {
  const index = (sorted.length - 1) * p;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (index - lower);
}
function summarize(sorted: number[]): GradeSummary {
  const average = sorted.reduce((sum, value) => sum + value, 0) / sorted.length;
  const variance = sorted.reduce((sum, value) => sum + (value - average) ** 2, 0) / sorted.length;
  return {
    count: sorted.length, average, median: getMedian(sorted), q1: quantile(sorted, 0.25), q3: quantile(sorted, 0.75),
    standardDeviation: Math.sqrt(variance), highest: sorted[sorted.length - 1], lowest: sorted[0],
  };
}
function makeStats(label: string, values: number[], subjects: Map<string, { subject: string; normalizedSubject: string; assessment: string; semester: string; values: number[] }>): ClassGradeStats {
  const sorted = [...values].sort((a, b) => a - b);
  const [cohort, speciality] = label.split(' / ');
  return {
    label, cohort, speciality: speciality ?? null, ...summarize(sorted),
    bands: BAND_DEFINITIONS.map((band) => ({ label: band.label, count: sorted.filter(band.matches).length })),
    subjects: [...subjects.entries()].map(([key, item]) => ({ ...summarize(item.values.sort((a, b) => a - b)), subject: item.subject, normalizedSubject: key.split('|')[0], assessment: item.assessment, semester: item.semester }))
      .sort((a, b) => b.average - a.average || b.count - a.count),
  };
}
export async function getClassAnalytics(): Promise<ClassAnalytics> {
  const db = createServiceRoleClient();
  const unavailable = (): ClassAnalytics => ({ status: 'unavailable', documents: 0, gradeRows: 0, numericEntries: 0, classes: [] });
  if (!db) return unavailable();
  const [documentsResult, gradeRowsResult] = await Promise.all([
    db.from('documents').select('id', { count: 'exact', head: true }).in('status', ['active', 'review_required']),
    db.from('grade_records').select('id', { count: 'exact', head: true }),
  ]);
  if (documentsResult.error || gradeRowsResult.error) {
    console.error('Class analytics count query failed', documentsResult.error?.message ?? gradeRowsResult.error?.message);
    return unavailable();
  }
  const links: GradeLinkRow[] = [];
  for (let start = 0; ; start += 1000) {
    const { data, error } = await db.from('student_name_candidate_records')
      .select('candidate:student_name_candidates!inner(cohort_context,group_context,programme_family_id,candidate_status),grade:grade_records!inner(grade_decimal,grade_value_kind,review_status,document_versions!grade_records_document_version_id_fkey(document_metadata!document_metadata_document_version_id_fkey(subject_raw_text,subject_normalized,assessment_raw_label,pdf_declared_semester)))')
      .eq('candidate.candidate_status', 'available').range(start, start + 999);
    if (error || !data) {
      console.error('Class analytics data query failed', error?.message ?? 'no data');
      return unavailable();
    }
    links.push(...(data as unknown as GradeLinkRow[]));
    if (data.length < 1000) break;
  }
  const valuesByClass = new Map<string, number[]>();
  const subjectsByClass = new Map<string, Map<string, { subject: string; normalizedSubject: string; assessment: string; semester: string; values: number[] }>>();
  for (const row of links) {
    const grade = row.grade;
    if (grade.grade_value_kind !== 'numeric' || grade.review_status !== 'approved' || grade.grade_decimal === null) continue;
    const label = academicClassLabel(row.candidate);
    const values = valuesByClass.get(label) ?? [];
    values.push(grade.grade_decimal);
    valuesByClass.set(label, values);
    const metadata = grade.document_versions?.document_metadata;
    const subject = metadata?.subject_raw_text?.trim() || 'Subject not stated';
    const normalizedSubject = metadata?.subject_normalized?.trim().toLowerCase() || subject.toLowerCase();
    const assessment = metadata?.assessment_raw_label?.trim() || 'Assessment not stated';
    const semester = metadata?.pdf_declared_semester?.trim() || 'Semester not stated';
    const key = `${normalizedSubject}|${assessment.toLowerCase()}|${semester.toLowerCase()}`;
    const bySubject = subjectsByClass.get(label) ?? new Map();
    const subjectGroup = bySubject.get(key) ?? { subject, normalizedSubject, assessment, semester, values: [] };
    subjectGroup.values.push(grade.grade_decimal);
    bySubject.set(key, subjectGroup);
    subjectsByClass.set(label, bySubject);
  }
  const classes = [...valuesByClass.entries()].map(([label, values]) => makeStats(label, values, subjectsByClass.get(label) ?? new Map()))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  return { status: 'ready', documents: documentsResult.count ?? 0, gradeRows: gradeRowsResult.count ?? 0, numericEntries: classes.reduce((sum, item) => sum + item.count, 0), classes };
}
