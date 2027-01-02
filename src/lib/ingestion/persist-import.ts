/**
 * Persist an ingestion payload (from the Python pipeline) into Supabase using
 * the service-role key (server-only). Idempotent via deterministic UUIDs and
 * upserts on the schema's unique constraints.
 *
 * Security notes:
 * - Never stores matricule (the schema has no matricule column).
 * - Never computes aggregates; stores raw grade notation + kind.
 * - grade_records.review_status stays 'needs_review' for quarantined files.
 * - Called by server-only code (API route / populate script) with the service client.
 */

import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface GradeRowPayload {
  page: number;
  source_row: number;
  first_name_raw: string | null;
  family_name_raw: string | null;
  full_name_raw: string | null;
  normalized_full_name: string | null;
  name_parse_status: string;
  grade_raw_text: string | null;
  grade_value_kind: string;
  grade_decimal: number | null;
  parser_confidence: number | null;
  source_row_fingerprint: string;
  candidate_key: string | null;
  groups: string[];
}

export interface MetadataPayload {
  programme_family?: string | null;
  subject_raw?: string | null;
  assessment_raw?: string | null;
  teacher_raw?: string | null;
  date_raw?: string | null;
  semester_declared?: string | null;
  [key: string]: unknown;
}

export interface PersistenceFile {
  source_filename: string;
  relative_path: string;
  content_sha256: string;
  byte_size: number;
  page_count: number | null;
  metadata: MetadataPayload;
  status: string;
  extraction_status: string;
  names_extracted: number;
  grade_rows_extracted: number;
  grade_rows: GradeRowPayload[];
}

export interface ImportPayload {
  persistence_files?: PersistenceFile[];
  [key: string]: unknown;
}

function deterministicUuid(seed: string): string {
  const hex = createHash('sha256').update(seed, 'utf8').digest('hex');
  // Format as a version-4-shaped UUID (Postgres accepts any hex uuid).
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-');
}

function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function splitCandidateContext(rawGroups: string[], relativePath: string): { cohorts: Set<string>; groups: Set<string> } {
  const cohorts = new Set<string>();
  const groups = new Set<string>();
  const levelPattern = /^(MRGL|MRINFO|MPGL|MP3I|MPSD|MR|MP|CPI|ING|MATH|TIC|INF|EEA|SE|MIM|PSD|MRE)(\d+)(.*)$/i;
  const embeddedSpecialties: Record<string, string> = {
    MRGL: 'GL',
    MRINFO: 'INFO',
    MPGL: 'GL',
    MP3I: '3I',
    MPSD: 'SD',
    MRE: 'ELEC',
  };

  for (const raw of rawGroups) {
    const value = raw.trim();
    if (!value) continue;
    const match = value.match(levelPattern);
    if (!match) {
      groups.add(value);
      continue;
    }

    const levelCode = match[1].toUpperCase();
    let canonicalCode = levelCode;
    let remainder = match[3].replace(/^[-_\s]+/, '').trim();
    if ((levelCode === 'MP' || levelCode === 'MR') && remainder) {
      const track = remainder.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (levelCode === 'MP') {
        canonicalCode = track === 'GL' || track === 'INFO' ? 'MPGL'
          : track === 'SD' || track === 'DS' ? 'MPDS' : track === '3I' ? 'MP3I' : 'MP';
        remainder = canonicalCode === 'MPGL' ? 'GL' : canonicalCode === 'MPDS' ? 'DATA SCIENCE' : canonicalCode === 'MP3I' ? '3I' : remainder;
      } else {
        canonicalCode = track === 'INF' || track === 'INFO' || track === 'GL' ? 'MRGL'
          : track === 'ELEC' || track === 'MIC' || track === 'MICRO' ? 'MRELEC' : 'MR';
        remainder = canonicalCode === 'MRGL' ? 'GL' : canonicalCode === 'MRELEC' ? 'MICROELECTRONIQUE' : remainder;
      }
    }
    cohorts.add(`${canonicalCode}${match[2]}`);
    if (embeddedSpecialties[canonicalCode]) groups.add(embeddedSpecialties[canonicalCode]);
    if (remainder && canonicalCode === levelCode) groups.add(remainder);
  }

  // Some PDFs only print TD/GEX groups in student rows. In that case the
  // folder's level directory supplies the cohort and track, for example
  // "ING3 INFO", "ING1 MICR", "MP1 GL", or "MR1 INF".
  const parts = relativePath.replace(/\\/g, '/').split('/');
  const levelFolder = parts.at(-2) ?? '';
  const levelMatch = levelFolder.match(/^(ING|CPI|TIC|EEA|MATH|INF|SE|MIM)\s*(\d+)(?:\s+(.+))?$/i);
  const postgradMatch = levelFolder.match(/^(MP|MR)\s*(\d+)(?:\s+(.+))?$/i);
  const match = levelMatch ?? postgradMatch;
  if (match) {
    const family = match[1].toUpperCase();
    const year = match[2];
    let track = match[3]?.trim().toUpperCase().replace(/^MICR$/, 'MIC');
    let cohort = `${family}${year}`;
    if (family === 'MP' || family === 'MR') {
      const key = (track ?? '').replace(/[^A-Z0-9]/g, '');
      const suffix = family === 'MP'
        ? (key === 'GL' || key === 'INFO' ? 'GL' : key === 'SD' || key === 'DS' ? 'DS' : key === '3I' ? '3I' : '')
        : (key === 'INF' || key === 'INFO' || key === 'GL' ? 'GL' : key === 'ELEC' || key === 'MIC' || key === 'MICRO' ? 'ELEC' : '');
      if (suffix) cohort = `${family}${suffix}${year}`;
      track = suffix === 'GL' ? 'GL' : suffix === 'DS' ? 'DATA SCIENCE' : suffix === '3I' ? '3I' : suffix === 'ELEC' ? 'MICROELECTRONIQUE' : track;
    }
    // The immediate PDF folder is authoritative for year/cohort. Some master
    // sheets also have row-level tokens such as PSD1, which are a class/group.
    for (const parsed of cohorts) {
      if (parsed !== cohort && /^(PSD|TD|GEX)\d+/i.test(parsed)) groups.add(parsed);
    }
    cohorts.clear();
    cohorts.add(cohort);
    if (track) groups.add(track);
  }

  // ISIMM's ING3 Informatics path is the Génie logiciel track; the broad
  // folder label should not compete with the more specific GL row label.
  if (cohorts.has('ING3') && groups.has('INFO')) {
    groups.delete('INFO');
    groups.add('GL');
  }

  return { cohorts, groups };
}

function candidateSpecialtyKey(cohorts: Set<string>, groups: Set<string>): string {
  const cohort = [...cohorts].sort()[0] ?? '';
  if (/^(MP|MR)/.test(cohort)) return cohort;
  const specialty = [...groups].map((value) => value.toUpperCase())
    .find((value) => ['GL', 'INFO', 'MICR', 'MIC', 'ELEC', '3I', 'DATA SCIENCE'].includes(value));
  return specialty ?? 'UNSPECIFIED';
}

function programmeForCohort(cohort: string, fallback: string | null): string | null {
  if (/^(CPI)/.test(cohort)) return 'preparatory';
  if (/^(ING)/.test(cohort)) return 'engineering';
  if (/^(MP|MR)/.test(cohort)) return 'master';
  if (/^(INF|TIC|EEA|MATH|SE|MIM|PSD)/.test(cohort)) return 'licence';
  return fallback;
}

function levelLabel(cohort: string): string {
  const labels: Record<string, string> = {
    MPGL1: 'Master professionnel Génie logiciel 1', MPGL2: 'Master professionnel Génie logiciel 2',
    MPDS1: 'Master professionnel Data Science 1', MPDS2: 'Master professionnel Data Science 2',
    MP3I1: 'Master professionnel Ingénierie en Instrumentation Industrielle 1',
    MP3I2: 'Master professionnel Ingénierie en Instrumentation Industrielle 2',
    MRGL1: 'Master recherche Génie logiciel 1', MRGL2: 'Master recherche Génie logiciel 2',
    MRELEC1: 'Master recherche Microélectronique et Instrumentation 1',
    MRELEC2: 'Master recherche Microélectronique et Instrumentation 2',
  };
  return labels[cohort] ?? cohort;
}

const CHUNK = 500;

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export interface PersistResult {
  documents: number;
  documentVersions: number;
  gradeRecords: number;
  candidates: number;
  academicLevels: number;
  candidateRecords: number;
  fileRecords: number;
  errors: string[];
}

export async function persistImport(
  payload: ImportPayload,
  db: SupabaseClient,
): Promise<PersistResult> {
  const files = payload.persistence_files ?? [];
  const result: PersistResult = {
    documents: 0,
    documentVersions: 0,
    gradeRecords: 0,
    candidates: 0,
    academicLevels: 0,
    candidateRecords: 0,
    fileRecords: 0,
    errors: [],
  };

  // ---- Pass 1: derive deterministic ids and collect grade rows / candidates ----
  interface PreparedFile {
    file: PersistenceFile;
    documentId: string;
    versionId: string;
    reviewStatus: 'needs_review' | 'approved';
  }
  interface PreparedGrade {
    id: string;
    documentVersionId: string;
    page: number;
    sourceRow: number;
    firstNameRaw: string | null;
    familyNameRaw: string | null;
    fullNameRaw: string | null;
    normalizedFullName: string | null;
    nameParseStatus: string;
    gradeRawText: string | null;
    gradeValueKind: string;
    gradeDecimal: number | null;
    parserConfidence: number | null;
    sourceRowFingerprint: string;
    candidateId: string;
    reviewStatus: 'needs_review' | 'approved';
  }

  const preparedFiles: PreparedFile[] = [];
  const allGrades: PreparedGrade[] = [];
  const candidateMap = new Map<string, {
    candidateId: string;
    displayName: string;
    normalized: string;
    programme: string | null;
    cohorts: Set<string>;
    groups: Set<string>;
    count: number;
  }>();

  for (const file of files) {
    const documentId = deterministicUuid(`doc:${file.relative_path}`);
    const versionId = deterministicUuid(`ver:${file.relative_path}:${file.content_sha256}`);
    const reviewStatus: 'needs_review' | 'approved' =
      file.status === 'review_required' || file.status === 'failed' ? 'needs_review' : 'approved';

    preparedFiles.push({ file, documentId, versionId, reviewStatus });

    for (const row of file.grade_rows ?? []) {
      if (!row.candidate_key) continue;
      const meta = file.metadata ?? {};
      const programme = meta.programme_family ?? null;
      const context = splitCandidateContext(row.groups ?? [], file.relative_path);
      const cohortKey = [...context.cohorts].sort().join('+') || 'UNKNOWN';
      const specialtyKey = candidateSpecialtyKey(context.cohorts, context.groups);
      const scopedCandidateKey = `${row.candidate_key}|${cohortKey}|${specialtyKey}`;
      const candidateId = deterministicUuid(`cand:${scopedCandidateKey}`);
      allGrades.push({
        id: deterministicUuid(`gr:${file.relative_path}:${row.page}:${row.source_row}`),
        documentVersionId: versionId,
        page: row.page,
        sourceRow: row.source_row,
        firstNameRaw: row.first_name_raw,
        familyNameRaw: row.family_name_raw,
        fullNameRaw: row.full_name_raw,
        normalizedFullName: row.normalized_full_name,
        nameParseStatus: row.name_parse_status,
        gradeRawText: row.grade_raw_text,
        gradeValueKind: row.grade_value_kind,
        gradeDecimal: row.grade_decimal,
        parserConfidence: row.parser_confidence,
        sourceRowFingerprint: row.source_row_fingerprint,
        candidateId,
        reviewStatus,
      });
      const existing = candidateMap.get(scopedCandidateKey);
      if (existing) {
        existing.count += 1;
        for (const cohort of context.cohorts) existing.cohorts.add(cohort);
        for (const group of context.groups) existing.groups.add(group);
      } else {
        candidateMap.set(scopedCandidateKey, {
          candidateId,
          displayName: row.full_name_raw ?? row.normalized_full_name ?? '',
          normalized: row.normalized_full_name ?? '',
          programme: programmeForCohort(cohortKey, programme as string | null),
          cohorts: context.cohorts,
          groups: context.groups,
          count: 1,
        });
      }
    }
  }

  // ---- Pass 2: documents + versions + metadata (per file) ----
  const existingDocumentSources = new Map<string, {
    drive_file_id: string;
    web_view_link: string | null;
    can_download: boolean | null;
  }>();
  for (const ids of chunk(preparedFiles.map((file) => file.documentId), CHUNK)) {
    const { data, error } = await db.from('documents')
      .select('id,drive_file_id,web_view_link,can_download')
      .in('id', ids);
    if (error) {
      result.errors.push(`existing document source links: ${error.message}`);
      continue;
    }
    for (const row of data ?? []) existingDocumentSources.set(row.id, row);
  }

  for (const pf of preparedFiles) {
    const { file, documentId, versionId, reviewStatus } = pf;
    const existingSource = existingDocumentSources.get(documentId);
    const driveFileId = existingSource?.drive_file_id ?? `local:${file.relative_path}`;
    const metadataStatus = reviewStatus === 'needs_review' ? 'needs_review' : 'approved';

    try {
      const { error } = await db.from('documents').upsert({
        id: documentId,
        drive_file_id: driveFileId,
        source_folder_path: file.relative_path,
        original_name: file.source_filename,
        mime_type: 'application/pdf',
        drive_size_bytes: file.byte_size,
        web_view_link: existingSource?.web_view_link ?? null,
        can_download: existingSource?.can_download ?? null,
        current_version_id: null,
        status: reviewStatus === 'needs_review' ? 'review_required' : 'active',
      }, { onConflict: 'drive_file_id' });
      if (error) result.errors.push(`documents ${file.source_filename}: ${error.message}`);

      const { error: ve } = await db.from('document_versions').upsert({
        id: versionId,
        document_id: documentId,
        content_sha256: file.content_sha256,
        byte_size: file.byte_size,
        page_count: file.page_count,
        parser_name: 'pypdfium2',
        parser_version: 'local-1',
        parser_profile: 'ISIMM_STANDARD_GRADE_SHEET_V1',
        extraction_status: file.extraction_status,
        review_status: reviewStatus,
        processed_at: new Date().toISOString(),
      }, { onConflict: 'document_id,content_sha256' });
      if (ve) result.errors.push(`document_versions ${file.source_filename}: ${ve.message}`);

      // Link document to its current version (FK set after version insert).
      const { error: de } = await db.from('documents')
        .update({ current_version_id: versionId })
        .eq('id', documentId);
      if (de) result.errors.push(`documents link ${file.source_filename}: ${de.message}`);

      const meta = file.metadata ?? {};
      const { error: me } = await db.from('document_metadata').upsert({
        id: deterministicUuid(`meta:${versionId}`),
        document_version_id: versionId,
        programme_family_id: asString(meta.programme_family),
        subject_raw_text: asString(meta.subject_raw),
        assessment_raw_label: asString(meta.assessment_raw),
        teacher_raw_text: asString(meta.teacher_raw),
        date_raw_text: asString(meta.date_raw),
        parsed_date: asString(meta.date_parsed),
        pdf_declared_semester: asString(meta.semester_declared),
        metadata_status: metadataStatus,
        provenance: {
          source: 'local_archive',
          relative_path: file.relative_path,
          source_filename: file.source_filename,
          date_precision: meta.date_precision ?? 'unknown',
          date_parse_status: meta.date_parse_status ?? 'unknown',
        },
      }, { onConflict: 'document_version_id' });
      if (me) result.errors.push(`document_metadata ${file.source_filename}: ${me.message}`);

      result.documents += 1;
      result.documentVersions += 1;
    } catch (err) {
      result.errors.push(`documents ${file.source_filename}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // ---- Pass 3: grade records (chunked upsert) ----
  for (const group of chunk(allGrades, CHUNK)) {
    const rows = group.map((g) => ({
      id: g.id,
      document_version_id: g.documentVersionId,
      page_number: g.page,
      source_row_number: g.sourceRow,
      first_name_raw: g.firstNameRaw,
      family_name_raw: g.familyNameRaw,
      full_name_raw: g.fullNameRaw,
      normalized_full_name: g.normalizedFullName,
      name_parse_status: g.nameParseStatus,
      grade_raw_text: g.gradeRawText,
      grade_value_kind: g.gradeValueKind,
      grade_decimal: g.gradeDecimal,
      parser_confidence: g.parserConfidence,
      review_status: g.reviewStatus,
      source_row_fingerprint: g.sourceRowFingerprint,
    }));
    const { error } = await db.from('grade_records').upsert(rows, {
      onConflict: 'document_version_id,page_number,source_row_number',
    });
    if (error) result.errors.push(`grade_records: ${error.message}`);
    else result.gradeRecords += group.length;
  }

  // ---- Pass 4: candidates (chunked upsert) ----
  const levelRows = new Map<string, { id: string; programme_family_id: string; raw_label: string; normalized_slug: string; confirmation_status: 'source_declared' }>();
  for (const c of candidateMap.values()) {
    for (const cohort of c.cohorts) {
      const family = programmeForCohort(cohort, c.programme);
      if (!family) continue;
      const id = deterministicUuid(`level:${family}:${cohort}`);
      levelRows.set(id, {
        id,
        programme_family_id: family,
        raw_label: levelLabel(cohort),
        normalized_slug: cohort.toLowerCase(),
        confirmation_status: 'source_declared',
      });
    }
  }
  for (const group of chunk([...levelRows.values()], CHUNK)) {
    const { error } = await db.from('academic_levels').upsert(group, { onConflict: 'programme_family_id,raw_label' });
    if (error) result.errors.push(`academic_levels: ${error.message}`);
    else result.academicLevels += group.length;
  }

  const candidateRows = [...candidateMap.values()].map((c) => {
    const cohort = [...c.cohorts].sort()[0] ?? null;
    const academicLevelId = cohort && c.programme
      ? deterministicUuid(`level:${c.programme}:${cohort}`)
      : null;
    return {
    id: c.candidateId,
    display_name: c.displayName,
    normalized_full_name: c.normalized,
    programme_family_id: c.programme,
    academic_level_id: academicLevelId,
    cohort_context: c.cohorts.size > 0 ? [...c.cohorts].sort().join('; ') : null,
    candidate_status: 'available' as const,
    source_row_count: c.count,
    group_context: c.groups.size > 0 ? [...c.groups].sort().join('; ') : null,
    };
  });
  for (const group of chunk(candidateRows, CHUNK)) {
    const { error } = await db.from('student_name_candidates').upsert(group, {
      onConflict: 'id',
    });
    if (error) result.errors.push(`student_name_candidates: ${error.message}`);
    else result.candidates += group.length;
  }

  // ---- Pass 5: candidate <-> grade links (chunked upsert) ----
  const linkRows = allGrades.map((g) => ({
    candidate_id: g.candidateId,
    grade_record_id: g.id,
    link_status: 'exact' as const,
  }));
  for (const group of chunk(linkRows, CHUNK)) {
    const { error } = await db.from('student_name_candidate_records').upsert(group, {
      onConflict: 'candidate_id,grade_record_id',
    });
    if (error) result.errors.push(`student_name_candidate_records: ${error.message}`);
    else result.candidateRecords += group.length;
  }

  return result;
}
