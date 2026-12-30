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
  driveFolderPath: string;
  programmeFamily: ProvenanceField<ProgrammeFamily>;
  level: ProvenanceField<string>;
  declaredSemester: ProvenanceField<string>;
  folderSemester: ProvenanceField<string>;
  subject: ProvenanceField<string>;
  assessment: ProvenanceField<string>;
  teacher: ProvenanceField<string>;
  documentDate: ProvenanceField<string>;
  versionHash: string;
  pageCount: number;
  lastIndexedAt: string | null;
  status: DocumentStatus;
  rows: GradeRow[];
  synthetic: true;
}

const unknown = <T,>(): ProvenanceField<T> => ({ value: null, provenance: 'unknown' });
const pdf = <T,>(value: T): ProvenanceField<T> => ({ value, provenance: 'pdf_text' });
const folder = <T,>(value: T): ProvenanceField<T> => ({ value, provenance: 'folder_path' });

// Matricule values in the fixture are discarded before serialization: they are never
// displayed or used as an account identity key.
const fixtureRows: GradeRow[] = fixture.documents[0].rows.map((r) => ({
  page: r.page,
  row: r.row,
  gradeRaw: r.gradeRaw,
  gradeKind: r.gradeKind as GradeKind,
  reviewStatus: r.reviewStatus as ReviewStatus,
}));

const reviewRows: GradeRow[] = fixtureRows.map((r) => ({
  ...r,
  reviewStatus: 'needs_review',
}));

export const syntheticDocuments: ArchiveDocument[] = [
  {
    id: fixture.documents[0].documentId,
    fileName: fixture.documents[0].fileName,
    sourceUrl: null,
    driveFolderPath: 'SYNTHETIC / Preparatory / SYNTHETIC_Semestre1',
    programmeFamily: folder('preparatory'),
    level: pdf(fixture.documents[0].level),
    declaredSemester: pdf(fixture.documents[0].pdfDeclaredSemester),
    folderSemester: folder(fixture.documents[0].driveFolderSemester),
    subject: pdf(fixture.documents[0].subject),
    assessment: pdf(fixture.documents[0].assessment),
    teacher: unknown(),
    documentDate: unknown(),
    versionHash: fixture.documents[0].versionHash,
    pageCount: 1,
    lastIndexedAt: null,
    status: 'active',
    rows: fixtureRows,
    synthetic: true,
  },
  {
    id: 'synthetic-doc-002',
    fileName: 'SYNTHETIC_Analyse_Example.pdf',
    sourceUrl: null,
    driveFolderPath: 'SYNTHETIC / Licence / SYNTHETIC_Semestre1',
    programmeFamily: folder('licence'),
    level: pdf('SYNTHETIC_L1'),
    declaredSemester: pdf('SYNTHETIC_S1'),
    folderSemester: folder('SYNTHETIC_Semestre1'),
    subject: pdf('SYNTHETIC_Analyse 1'),
    assessment: pdf('SYNTHETIC_DS'),
    teacher: unknown(),
    documentDate: unknown(),
    versionHash: 'synthetic-sha256-not-a-real-hash-002',
    pageCount: 1,
    lastIndexedAt: null,
    status: 'active',
    rows: fixtureRows,
    synthetic: true,
  },
  {
    id: 'synthetic-doc-003',
    fileName: 'SYNTHETIC_Reseaux_Example.pdf',
    sourceUrl: null,
    driveFolderPath: 'SYNTHETIC / Engineering / SYNTHETIC_Semestre2',
    programmeFamily: folder('engineering'),
    level: pdf('SYNTHETIC_ING1'),
    declaredSemester: unknown(),
    folderSemester: folder('SYNTHETIC_Semestre2'),
    subject: pdf('SYNTHETIC_Réseaux'),
    assessment: pdf('SYNTHETIC_Examen'),
    teacher: unknown(),
    documentDate: unknown(),
    versionHash: 'synthetic-sha256-not-a-real-hash-003',
    pageCount: 2,
    lastIndexedAt: null,
    status: 'review_required',
    rows: reviewRows,
    synthetic: true,
  },
  {
    id: 'synthetic-doc-004',
    fileName: 'SYNTHETIC_Memoire_Example.pdf',
    sourceUrl: null,
    driveFolderPath: 'SYNTHETIC / Master / SYNTHETIC_Semestre1',
    programmeFamily: folder('master'),
    level: pdf('SYNTHETIC_M1'),
    declaredSemester: unknown(),
    folderSemester: folder('SYNTHETIC_Semestre1'),
    subject: pdf('SYNTHETIC_Mémoire'),
    assessment: unknown(),
    teacher: unknown(),
    documentDate: unknown(),
    versionHash: 'synthetic-sha256-not-a-real-hash-004',
    pageCount: 1,
    lastIndexedAt: null,
    status: 'active',
    rows: fixtureRows,
    synthetic: true,
  },
  {
    id: 'synthetic-doc-005',
    fileName: 'SYNTHETIC_Inaccessible_Example.pdf',
    sourceUrl: null,
    driveFolderPath: 'SYNTHETIC / Restricted',
    programmeFamily: unknown(),
    level: unknown(),
    declaredSemester: unknown(),
    folderSemester: unknown(),
    subject: unknown(),
    assessment: unknown(),
    teacher: unknown(),
    documentDate: unknown(),
    versionHash: 'synthetic-sha256-not-a-real-hash-005',
    pageCount: 0,
    lastIndexedAt: null,
    status: 'inaccessible',
    rows: [],
    synthetic: true,
  },
  {
    id: 'synthetic-doc-006',
    fileName: 'SYNTHETIC_Removed_Example.pdf',
    sourceUrl: null,
    driveFolderPath: 'SYNTHETIC / Archived',
    programmeFamily: unknown(),
    level: unknown(),
    declaredSemester: unknown(),
    folderSemester: unknown(),
    subject: unknown(),
    assessment: unknown(),
    teacher: unknown(),
    documentDate: unknown(),
    versionHash: 'synthetic-sha256-not-a-real-hash-006',
    pageCount: 0,
    lastIndexedAt: null,
    status: 'removed',
    rows: [],
    synthetic: true,
  },
];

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
