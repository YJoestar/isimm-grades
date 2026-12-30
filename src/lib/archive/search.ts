import type { ArchiveDocument, DocumentStatus, ProgrammeFamily } from '@/data/archive';

export interface ArchiveFilters {
  q: string;
  programme: ProgrammeFamily | 'all';
  level: string;
  academicYear?: string;
  declaredSemester?: string;
  folderSemester?: string;
  subject?: string;
  assessment?: string;
  status: DocumentStatus | 'all';
}

export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('en')
    .trim();
}

const programmeAliases: Record<ProgrammeFamily, string> = {
  preparatory: 'preparatory préparatoire',
  licence: 'licence',
  engineering: 'engineering ingénieur',
  master: 'master',
  other: '',
};

function haystack(doc: ArchiveDocument): string {
  const fields = [
    doc.fileName,
    doc.driveFolderPath,
    doc.programmeFamily.value ?? '',
    doc.programmeFamily.value ? programmeAliases[doc.programmeFamily.value] : '',
    doc.level.value ?? '',
    doc.declaredSemester.value ?? '',
    doc.folderSemester.value ?? '',
    doc.subject.value ?? '',
    doc.assessment.value ?? '',
    doc.teacher.value ?? '',
    doc.status,
  ];
  return normalizeSearch(fields.join(' '));
}

export function filterDocuments(
  docs: ArchiveDocument[],
  filters: ArchiveFilters,
): ArchiveDocument[] {
  const tokens = normalizeSearch(filters.q).split(/\s+/).filter(Boolean);

  return docs.filter((doc) => {
    if (filters.programme !== 'all' && doc.programmeFamily.value !== filters.programme) {
      return false;
    }
    if (filters.level && doc.level.value !== filters.level) {
      return false;
    }
    if (filters.academicYear && doc.academicYear.value !== filters.academicYear) {
      return false;
    }
    if (filters.declaredSemester && doc.declaredSemester.value !== filters.declaredSemester) {
      return false;
    }
    if (filters.folderSemester && doc.folderSemester.value !== filters.folderSemester) {
      return false;
    }
    if (filters.subject && doc.subject.value !== filters.subject) {
      return false;
    }
    if (filters.assessment && doc.assessment.value !== filters.assessment) {
      return false;
    }
    if (filters.status !== 'all' && doc.status !== filters.status) {
      return false;
    }
    const text = haystack(doc);
    return tokens.every((token) => text.includes(token));
  });
}

export function collectedLevels(docs: ArchiveDocument[]): string[] {
  return collectedValues(docs.map((document) => document.level.value));
}

export function collectedValues(values: Array<string | null>): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))].sort(
    (a, b) => a.localeCompare(b, 'fr', { numeric: true, sensitivity: 'base' }),
  );
}
