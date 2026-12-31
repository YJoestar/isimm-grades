import fixture from '../../fixtures/synthetic-grade-records.json';

export type CoreProgrammeFamily = 'preparatory' | 'licence' | 'engineering' | 'master';
export type ProgrammeFamily = CoreProgrammeFamily | 'other';
export type DocumentStatus =
  | 'active'
  | 'review_required'
  | 'inaccessible'
  | 'removed'
  | 'unsupported';
export type Provenance = 'pdf_text' | 'folder_path' | 'admin_curated' | 'unknown';
export type GradeKind =
  | 'numeric'
  | 'absence'
  | 'blank'
  | 'dash'
  | 'not_applicable'
  | 'unparsed';
export type ReviewStatus = 'approved' | 'needs_review';

export interface ProvenanceField<T> {
  value: T | null;
  provenance: Provenance;
}

export interface GradeRow {
  page: number;
  row: number;
  gradeRaw: string;
  gradeKind: GradeKind;
  reviewStatus: ReviewStatus;
}

export interface ArchiveDocument {
  id: string;
  fileName: string;
  sourceUrl: string | null;
  sourceRecordUrl: string;
  sourceAvailable: boolean;
  driveFolderPath: string;
  programmeFamily: ProvenanceField<ProgrammeFamily>;
  level: ProvenanceField<string | null>;
  academicYear: ProvenanceField<string | null>;
  declaredSemester: ProvenanceField<string | null>;
  folderSemester: ProvenanceField<string | null>;
  subject: ProvenanceField<string | null>;
  assessment: ProvenanceField<string | null>;
  teacher: ProvenanceField<string>;
  documentDate: ProvenanceField<string>;
  versionHash: string;
  pageCount: number;
  lastIndexedAt: string | null;
  status: DocumentStatus;
  rows: GradeRow[];
  synthetic: boolean;
}

export interface ResultRecord {
  id: string;
  documentId: string;
  documentName: string;
  sourceRecordUrl: string;
  sourceUrl: string | null;
  sourceAvailable: boolean;
  sourceFolder: string;
  programmeFamily: ProgrammeFamily;
  level: string | null;
  academicYear: string | null;
  declaredSemester: string | null;
  folderSemester: string | null;
  subject: string | null;
  assessment: string | null;
  teacher: string | null;
  documentDate: string | null;
  page: number;
  row: number;
  gradeRaw: string;
  gradeKind: GradeKind;
  reviewStatus: ReviewStatus;
  versionHash: string;
  lastIndexedAt: string | null;
  documentStatus: DocumentStatus;
  provenance: {
    programme: Provenance;
    level: Provenance;
    academicYear: Provenance;
    declaredSemester: Provenance;
    folderSemester: Provenance;
    subject: Provenance;
    assessment: Provenance;
  };
}

const unknown = <T,>(): ProvenanceField<T> => ({ value: null, provenance: 'unknown' });
const pdf = <T,>(value: T): ProvenanceField<T> => ({ value, provenance: 'pdf_text' });
const folder = <T,>(value: T): ProvenanceField<T> => ({ value, provenance: 'folder_path' });

function documentStatus(fileName: string): DocumentStatus {
  if (/inaccessible/i.test(fileName)) return 'inaccessible';
  if (/removed/i.test(fileName)) return 'removed';
  return 'active';
}

function buildDocuments(): ArchiveDocument[] {
  return fixture.documents.map((doc) => ({
    id: doc.documentId,
    fileName: doc.fileName,
    sourceUrl: null,
    sourceRecordUrl: `/documents/${doc.documentId}`,
    sourceAvailable: Boolean(doc.sourceAvailable),
    driveFolderPath: doc.driveFolderPath,
    programmeFamily: folder(doc.programmeFamily as ProgrammeFamily),
    level: pdf(doc.level),
    academicYear: pdf(doc.academicYear),
    declaredSemester: pdf(doc.pdfDeclaredSemester),
    folderSemester: folder(doc.driveFolderSemester),
    subject: pdf(doc.subject),
    assessment: pdf(doc.assessment),
    teacher: unknown(),
    documentDate: unknown(),
    versionHash: `synthetic-sha256-not-a-real-hash-${doc.documentId.slice(-3)}`,
    pageCount: doc.pageCount,
    lastIndexedAt: doc.lastIndexedAt ?? null,
    status: documentStatus(doc.fileName),
    rows: doc.rows.map((row) => ({
      page: row.page,
      row: row.row,
      gradeRaw: row.gradeRaw,
      gradeKind: row.gradeKind as GradeKind,
      reviewStatus: row.reviewStatus as ReviewStatus,
    })),
    synthetic: true,
  }));
}

export const syntheticDocuments: ArchiveDocument[] = buildDocuments();

export function getDocumentById(id: string): ArchiveDocument | undefined {
  return syntheticDocuments.find((doc) => doc.id === id);
}

export const programmeFamilies: CoreProgrammeFamily[] = [
  'preparatory',
  'licence',
  'engineering',
  'master',
];

export function programmeLabel(
  family: ProgrammeFamily | null,
  d: { home: { programme: Record<CoreProgrammeFamily, string>; programmeFallback: string } },
): string {
  if (family && family !== 'other') return d.home.programme[family];
  return d.home.programmeFallback;
}

export function semesterNumber(value: string | null): number | null {
  if (!value) return null;
  const labelled = value.match(/(?:s|semestre|semester)\s*[-_ ]?\s*(\d)/i);
  if (labelled) return Number(labelled[1]);
  const trailing = value.match(/(\d)\s*$/);
  return trailing ? Number(trailing[1]) : null;
}

export const syntheticResults: ResultRecord[] = syntheticDocuments.flatMap((doc) =>
  doc.rows.map((row) => ({
    id: `${doc.id}:${row.page}:${row.row}`,
    documentId: doc.id,
    documentName: doc.fileName,
    sourceRecordUrl: doc.sourceRecordUrl,
    sourceUrl: doc.sourceUrl,
    sourceAvailable: doc.sourceAvailable,
    sourceFolder: doc.driveFolderPath,
    programmeFamily: doc.programmeFamily.value ?? 'other',
    level: doc.level.value,
    academicYear: doc.academicYear.value,
    declaredSemester: doc.declaredSemester.value,
    folderSemester: doc.folderSemester.value,
    subject: doc.subject.value,
    assessment: doc.assessment.value,
    teacher: doc.teacher.value,
    documentDate: doc.documentDate.value,
    page: row.page,
    row: row.row,
    gradeRaw: row.gradeRaw,
    gradeKind: row.gradeKind,
    reviewStatus: row.reviewStatus,
    versionHash: doc.versionHash,
    lastIndexedAt: doc.lastIndexedAt,
    documentStatus: doc.status,
    provenance: {
      programme: doc.programmeFamily.provenance,
      level: doc.level.provenance,
      academicYear: doc.academicYear.provenance,
      declaredSemester: doc.declaredSemester.provenance,
      folderSemester: doc.folderSemester.provenance,
      subject: doc.subject.provenance,
      assessment: doc.assessment.provenance,
    },
  })),
);

export function getResultRecordById(id: string): ResultRecord | undefined {
  return syntheticResults.find((record) => record.id === id);
}

export function resultPeriodLabel(record: ResultRecord): string {
  const parts = [record.academicYear, record.declaredSemester].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : 'Not stated in source';
}

export function isSemesterMismatch(record: ResultRecord): boolean {
  const declared = semesterNumber(record.declaredSemester);
  const folder = semesterNumber(record.folderSemester);
  return declared !== null && folder !== null && declared !== folder;
}
