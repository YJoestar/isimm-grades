import 'server-only';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import type { GradeSummary, SubjectAssessmentStats } from './classes';
import { academicClassLabel } from './classes';

export interface ProfileDocumentStats extends GradeSummary { document: string }
export interface ClaimedProfileStats {
  candidateId: string; displayName: string; classLabel: string; count: number;
  summary: GradeSummary | null; subjects: SubjectAssessmentStats[]; documents: ProfileDocumentStats[];
}
export interface ProfileAnalytics {
  status: 'ready' | 'unavailable'; profiles: ClaimedProfileStats[];
}
interface CandidateClaim {
  candidate_id: string;
  student_name_candidates: {
    display_name: string; cohort_context: string | null; group_context: string | null;
    programme_family_id: string | null;
  };
}
interface ProfileGradeLink {
  candidate_id: string;
  grade: {
    grade_decimal: number | null; grade_value_kind: string; review_status: string;
    document_versions: {
      documents: { original_name: string } | null;
      document_metadata: { subject_raw_text: string | null; subject_normalized: string | null; assessment_raw_label: string | null; pdf_declared_semester: string | null } | null;
    } | null;
  };
}
function summary(values: number[]): GradeSummary {
  const sorted = [...values].sort((a, b) => a - b);
  const percentile = (p: number) => {
    const position = (sorted.length - 1) * p;
    const lower = Math.floor(position); const upper = Math.ceil(position);
    return lower === upper ? sorted[lower] : sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
  };
  const middle = Math.floor(sorted.length / 2);
  const average = sorted.reduce((sum, value) => sum + value, 0) / sorted.length;
  return {
    count: sorted.length, average,
    median: sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle],
    q1: percentile(0.25), q3: percentile(0.75),
    standardDeviation: Math.sqrt(sorted.reduce((sum, value) => sum + (value - average) ** 2, 0) / sorted.length),
    lowest: sorted[0], highest: sorted[sorted.length - 1],
  };
}
const readyEmpty: ProfileAnalytics = { status: 'ready', profiles: [] };

export async function getProfileAnalytics(userId: string): Promise<ProfileAnalytics> {
  const db = createServiceRoleClient();
  if (!db) return { status: 'unavailable', profiles: [] };
  const { data: claims, error: claimsError } = await db.from('profile_name_claims')
    .select('candidate_id,student_name_candidates!inner(display_name,cohort_context,group_context,programme_family_id)')
    .eq('user_id', userId).is('revoked_at', null);
  if (claimsError) {
    console.error('Profile analytics claims query failed', claimsError.message);
    return { status: 'unavailable', profiles: [] };
  }
  const activeClaims = (claims ?? []) as unknown as CandidateClaim[];
  if (activeClaims.length === 0) return readyEmpty;
  const candidateById = new Map(activeClaims.map((claim) => [claim.candidate_id, claim]));
  const links: ProfileGradeLink[] = [];
  const candidateIds = [...candidateById.keys()];
  for (let start = 0; ; start += 1000) {
    const { data, error } = await db.from('student_name_candidate_records')
      .select('candidate_id,grade:grade_records!inner(grade_decimal,grade_value_kind,review_status,document_versions!grade_records_document_version_id_fkey(documents!document_versions_document_id_fkey(original_name),document_metadata!document_metadata_document_version_id_fkey(subject_raw_text,subject_normalized,assessment_raw_label,pdf_declared_semester)))')
      .in('candidate_id', candidateIds).eq('grade.grade_value_kind', 'numeric').eq('grade.review_status', 'approved')
      .range(start, start + 999);
    if (error || !data) {
      console.error('Profile analytics grade query failed', error?.message ?? 'no data');
      return { status: 'unavailable', profiles: [] };
    }
    links.push(...(data as unknown as ProfileGradeLink[]));
    if (data.length < 1000) break;
  }

  const valuesByCandidate = new Map<string, number[]>();
  const subjectsByCandidate = new Map<string, Map<string, { subject: string; normalizedSubject: string; assessment: string; semester: string; values: number[] }>>();
  const docsByCandidate = new Map<string, Map<string, { document: string; values: number[] }>>();
  for (const link of links) {
    const value = link.grade.grade_decimal;
    if (value === null || !candidateById.has(link.candidate_id)) continue;
    const values = valuesByCandidate.get(link.candidate_id) ?? [];
    values.push(value); valuesByCandidate.set(link.candidate_id, values);
    const metadata = link.grade.document_versions?.document_metadata;
    const subject = metadata?.subject_raw_text?.trim() || 'Subject not stated';
    const normalizedSubject = metadata?.subject_normalized?.trim().toLowerCase() || subject.toLowerCase();
    const assessment = metadata?.assessment_raw_label?.trim() || 'Assessment not stated';
    const semester = metadata?.pdf_declared_semester?.trim() || 'Semester not stated';
    const subjectKey = `${normalizedSubject}|${assessment.toLowerCase()}|${semester.toLowerCase()}`;
    const subjectMap = subjectsByCandidate.get(link.candidate_id) ?? new Map();
    const subjectStats = subjectMap.get(subjectKey) ?? { subject, normalizedSubject, assessment, semester, values: [] };
    subjectStats.values.push(value); subjectMap.set(subjectKey, subjectStats); subjectsByCandidate.set(link.candidate_id, subjectMap);
    const document = link.grade.document_versions?.documents?.original_name || 'Source filename unavailable';
    const documentMap = docsByCandidate.get(link.candidate_id) ?? new Map();
    const docStats = documentMap.get(document) ?? { document, values: [] };
    docStats.values.push(value); documentMap.set(document, docStats); docsByCandidate.set(link.candidate_id, documentMap);
  }
  return {
    status: 'ready',
    profiles: activeClaims.map((claim) => {
      const candidate = claim.student_name_candidates;
      const candidateValues = valuesByCandidate.get(claim.candidate_id) ?? [];
      const subjectMap = subjectsByCandidate.get(claim.candidate_id) ?? new Map();
      const documentMap = docsByCandidate.get(claim.candidate_id) ?? new Map();
      return {
        candidateId: claim.candidate_id, displayName: candidate.display_name,
        classLabel: academicClassLabel({ cohort_context: candidate.cohort_context, group_context: candidate.group_context, programme_family_id: candidate.programme_family_id }),
        count: candidateValues.length, summary: candidateValues.length ? summary(candidateValues) : null,
        subjects: [...subjectMap.values()].map((item) => ({ ...summary(item.values), subject: item.subject, normalizedSubject: item.normalizedSubject, assessment: item.assessment, semester: item.semester }))
          .sort((a, b) => b.average - a.average || b.count - a.count),
        documents: [...documentMap.values()].map((item) => ({ ...summary(item.values), document: item.document }))
          .sort((a, b) => b.average - a.average || b.count - a.count),
      };
    }).sort((a, b) => a.classLabel.localeCompare(b.classLabel, undefined, { numeric: true })),
  };
}
