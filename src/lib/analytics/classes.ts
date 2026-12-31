import 'server-only';
import { createServiceRoleClient } from '@/lib/supabase/admin';

export interface GradeBand { label: string; count: number }
export interface ClassGradeStats {
  label: string; cohort: string; speciality: string | null; count: number;
  average: number; median: number; highest: number; lowest: number; bands: GradeBand[];
}
export interface ClassAnalytics {
  status: 'ready' | 'unavailable'; documents: number; gradeRows: number;
  numericEntries: number; classes: ClassGradeStats[];
}
interface GradeLinkRow {
  candidate: { cohort_context: string | null; group_context: string | null; programme_family_id: string | null; candidate_status: string };
  grade: { grade_decimal: number | null; grade_value_kind: string; review_status: string };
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
function specialityFor(row: GradeLinkRow['candidate']): string | null {
  const cohort = row.cohort_context ?? '';
  if (/^(MP|MR)/i.test(cohort) || row.programme_family_id !== 'engineering') return null;
  const tokens = (row.group_context ?? '').split(';').map((part) => part.trim().toUpperCase());
  if (tokens.includes('GL')) return 'GL';
  if (tokens.some((part) => ['MIC', 'MICR', 'ELEC'].includes(part))) return 'MIC';
  if (tokens.includes('INFO')) return 'INFO';
  return null;
}
function getMedian(sorted: number[]): number {
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}
function makeStats(label: string, values: number[]): ClassGradeStats {
  const sorted = [...values].sort((a, b) => a - b);
  const [cohort, speciality] = label.split(' / ');
  return {
    label, cohort, speciality: speciality ?? null, count: sorted.length,
    average: sorted.reduce((sum, value) => sum + value, 0) / sorted.length,
    median: getMedian(sorted), highest: sorted[sorted.length - 1], lowest: sorted[0],
    bands: BAND_DEFINITIONS.map((band) => ({ label: band.label, count: sorted.filter(band.matches).length })),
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
      .select('candidate:student_name_candidates!inner(cohort_context,group_context,programme_family_id,candidate_status),grade:grade_records!inner(grade_decimal,grade_value_kind,review_status)')
      .eq('candidate.candidate_status', 'available').range(start, start + 999);
    if (error || !data) {
      console.error('Class analytics data query failed', error?.message ?? 'no data');
      return unavailable();
    }
    links.push(...(data as unknown as GradeLinkRow[]));
    if (data.length < 1000) break;
  }
  const valuesByClass = new Map<string, number[]>();
  for (const row of links) {
    const grade = row.grade;
    if (grade.grade_value_kind !== 'numeric' || grade.review_status !== 'approved' || grade.grade_decimal === null) continue;
    const cohort = row.candidate.cohort_context ?? 'Unknown';
    const speciality = specialityFor(row.candidate);
    const label = speciality ? `${cohort} / ${speciality}` : cohort;
    const values = valuesByClass.get(label) ?? [];
    values.push(grade.grade_decimal);
    valuesByClass.set(label, values);
  }
  const classes = [...valuesByClass.entries()].map(([label, values]) => makeStats(label, values))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  return { status: 'ready', documents: documentsResult.count ?? 0, gradeRows: gradeRowsResult.count ?? 0, numericEntries: classes.reduce((sum, item) => sum + item.count, 0), classes };
}
