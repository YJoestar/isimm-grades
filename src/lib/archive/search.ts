import type { ArchiveDocument, DocumentStatus, ProgrammeFamily } from '@/data/archive';

export interface ArchiveFilters {
  q: string;
  programme: ProgrammeFamily | 'all';
  level: string;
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
    if (filters.status !== 'all' && doc.status !== filters.status) {
      return false;
    }
    const text = haystack(doc);
    return tokens.every((token) => text.includes(token));
  });
}

export function collectedLevels(docs: ArchiveDocument[]): string[] {
  return [...new Set(docs.map((d) => d.level.value).filter((v): v is string => Boolean(v)))].sort();
}
