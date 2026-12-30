import {
  isSemesterMismatch,
  resultPeriodLabel,
  semesterNumber,
  type ResultRecord,
} from '@/data/archive';

export type VerificationFilter = 'all' | 'approved' | 'needs_review';
export type SourceFilter = 'all' | 'available' | 'unavailable';

export interface ResultFilters {
  q: string;
  year: string;
  semester: string;
  assessment: string;
  verification: VerificationFilter;
  source: SourceFilter;
}

export interface ResultSort {
  key: ResultSortKey;
  dir: 'asc' | 'desc';
}

export type ResultSortKey = 'subject' | 'assessment' | 'period' | 'result' | 'source';

export const emptyResultFilters: ResultFilters = {
  q: '',
  year: 'all',
  semester: 'all',
  assessment: 'all',
  verification: 'all',
  source: 'all',
};

export const resultPageSizes = [12, 24, 48] as const;
export type ResultPageSize = (typeof resultPageSizes)[number];

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

const programmeAliases: Record<string, string> = {
  preparatory: 'preparatory preparatory cycle cpi',
  licence: 'licence l1 l2',
  engineering: 'engineering ing cycle',
  master: 'master m1 m2',
  other: 'other not stated',
};

function haystack(record: ResultRecord): string {
  return [record.documentName, record.sourceFolder, record.subject, record.assessment, record.level,
    record.academicYear, record.declaredSemester, record.folderSemester, record.teacher,
    record.gradeRaw, record.reviewStatus, record.documentStatus, record.programmeFamily,
    programmeAliases[record.programmeFamily] ?? '']
    .filter(Boolean)
    .join(' ')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('en')
    .trim();
}

export function filterResults(
  records: ResultRecord[],
  filters: ResultFilters,
): ResultRecord[] {
  const tokens = filters.q
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('en')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  return records.filter((record) => {
    if (filters.year !== 'all' && record.academicYear !== filters.year) return false;

    if (filters.semester !== 'all') {
      const selected = Number(filters.semester.replace(/\D/g, ''));
      if (semesterNumber(record.declaredSemester) !== selected) return false;
    }

    if (filters.assessment !== 'all' && record.assessment !== filters.assessment) return false;

    if (filters.verification !== 'all' && record.reviewStatus !== filters.verification) return false;

    if (filters.source === 'available' && !record.sourceAvailable) return false;
    if (filters.source === 'unavailable' && record.sourceAvailable) return false;

    if (tokens.length > 0) {
      const text = haystack(record);
      if (!tokens.every((token) => text.includes(token))) return false;
    }

    return true;
  });
}

export function availableYears(records: ResultRecord[]): string[] {
  return [...new Set(records.map((record) => record.academicYear).filter((year): year is string => Boolean(year)))]
    .sort(collator.compare);
}

export function availableSemesters(records: ResultRecord[]): string[] {
  return [...new Set(
    records
      .map((record) => record.declaredSemester)
      .filter((semester): semester is string => Boolean(semester))
      .map((semester) => `S${semesterNumber(semester) ?? ''}`)
      .filter((semester) => !semester.endsWith('S')),
  )].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
}

export function availableAssessments(records: ResultRecord[]): string[] {
  return [...new Set(records.map((record) => record.assessment).filter((value): value is string => Boolean(value)))]
    .sort(collator.compare);
}

function compareText(a: string | null, b: string | null): number {
  return collator.compare(a ?? '', b ?? '');
}

function compareResult(a: ResultRecord, b: ResultRecord): number {
  const left = gradeSortValue(a.gradeRaw);
  const right = gradeSortValue(b.gradeRaw);

  if (left.numeric && right.numeric) return left.value - right.value;
  if (left.numeric) return -1;
  if (right.numeric) return 1;
  if (left.rank !== right.rank) return left.rank - right.rank;
  return collator.compare(a.gradeRaw, b.gradeRaw);
}

function gradeSortValue(raw: string): { numeric: boolean; value: number; rank: number } {
  const trimmed = raw.trim();
  if (trimmed === '') return { numeric: false, value: 0, rank: 2 };
  if (/^abs$/i.test(trimmed)) return { numeric: false, value: 0, rank: 1 };
  if (/^[-–—]$/.test(trimmed)) return { numeric: false, value: 0, rank: 3 };
  const normalized = trimmed.replace(/\s/g, '').replace(',', '.');
  const parsed = Number(normalized);
  if (Number.isFinite(parsed) && trimmed !== '-' && trimmed !== '—') {
    return { numeric: true, value: parsed, rank: 0 };
  }
  return { numeric: false, value: 0, rank: 4 };
}

export function sortResults(
  records: ResultRecord[],
  sort: ResultSort,
): ResultRecord[] {
  const sorted = [...records].sort((a, b) => {
    let comparison = 0;

    switch (sort.key) {
      case 'subject':
        comparison = compareText(a.subject, b.subject);
        break;
      case 'assessment':
        comparison = compareText(a.assessment, b.assessment);
        break;
      case 'period':
        comparison = compareText(resultPeriodLabel(a), resultPeriodLabel(b));
        break;
      case 'result':
        comparison = compareResult(a, b);
        break;
      case 'source':
        comparison = compareText(a.sourceAvailable ? 'available' : 'unavailable', b.sourceAvailable ? 'available' : 'unavailable')
          || compareText(a.documentName, b.documentName);
        break;
    }

    if (comparison === 0) comparison = a.id.localeCompare(b.id);
    return sort.dir === 'asc' ? comparison : -comparison;
  });

  return sorted;
}

export interface PaginatedResults {
  items: ResultRecord[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  start: number;
  end: number;
}

export function paginateResults(
  records: ResultRecord[],
  page: number,
  pageSize: number,
): PaginatedResults {
  const safePageSize = resultPageSizes.includes(pageSize as ResultPageSize) ? pageSize : 12;
  const totalPages = Math.max(1, Math.ceil(records.length / safePageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * safePageSize;
  const items = records.slice(start, start + safePageSize);

  return {
    items,
    total: records.length,
    page: safePage,
    pageSize: safePageSize,
    totalPages,
    start: records.length === 0 ? 0 : start + 1,
    end: start + items.length,
  };
}

export function hasActiveFilters(filters: ResultFilters): boolean {
  return filters.q.trim() !== ''
    || filters.year !== 'all'
    || filters.semester !== 'all'
    || filters.assessment !== 'all'
    || filters.verification !== 'all'
    || filters.source !== 'all';
}

export function activeFilterCount(filters: ResultFilters): number {
  return [
    filters.q.trim() !== '',
    filters.year !== 'all',
    filters.semester !== 'all',
    filters.assessment !== 'all',
    filters.verification !== 'all',
    filters.source !== 'all',
  ].filter(Boolean).length;
}

export function readResultState(params: URLSearchParams): {
  filters: ResultFilters;
  sort: ResultSort;
  page: number;
  pageSize: ResultPageSize;
  groupBy: boolean;
} {
  const sortKey = params.get('sort');
  const key: ResultSortKey = sortKey === 'subject' || sortKey === 'assessment'
    || sortKey === 'period' || sortKey === 'result' || sortKey === 'source'
    ? sortKey
    : 'period';

  const pageSizeParam = Number(params.get('pageSize'));
  const pageSize: ResultPageSize = resultPageSizes.includes(pageSizeParam as ResultPageSize)
    ? (pageSizeParam as ResultPageSize)
    : 12;

  return {
    filters: {
      q: params.get('q') ?? '',
      year: params.get('year') ?? 'all',
      semester: params.get('semester') ?? 'all',
      assessment: params.get('assessment') ?? 'all',
      verification:
        params.get('verification') === 'approved' || params.get('verification') === 'needs_review'
          ? (params.get('verification') as ResultFilters['verification'])
          : 'all',
      source:
        params.get('source') === 'available' || params.get('source') === 'unavailable'
          ? (params.get('source') as ResultFilters['source'])
          : 'all',
    },
    sort: { key, dir: params.get('dir') === 'desc' ? 'desc' : 'asc' },
    page: Math.max(1, Number(params.get('page')) || 1),
    pageSize,
    groupBy: params.get('group') !== 'off',
  };
}

export function buildResultQuery(
  base: string,
  state: {
    filters: ResultFilters;
    sort: ResultSort;
    page: number;
    pageSize: ResultPageSize;
    groupBy: boolean;
  },
): string {
  const params = new URLSearchParams(base);

  if (state.filters.q.trim()) params.set('q', state.filters.q.trim());
  else params.delete('q');

  if (state.filters.year !== 'all') params.set('year', state.filters.year);
  else params.delete('year');

  if (state.filters.semester !== 'all') params.set('semester', state.filters.semester);
  else params.delete('semester');

  if (state.filters.assessment !== 'all') params.set('assessment', state.filters.assessment);
  else params.delete('assessment');

  if (state.filters.verification !== 'all') params.set('verification', state.filters.verification);
  else params.delete('verification');

  if (state.filters.source !== 'all') params.set('source', state.filters.source);
  else params.delete('source');

  if (state.sort.key !== 'period') params.set('sort', state.sort.key);
  else params.delete('sort');

  if (state.sort.dir !== 'asc') params.set('dir', state.sort.dir);
  else params.delete('dir');

  if (state.page > 1) params.set('page', String(state.page));
  else params.delete('page');

  if (state.pageSize !== 12) params.set('pageSize', String(state.pageSize));
  else params.delete('pageSize');

  if (!state.groupBy) params.set('group', 'off');
  else params.delete('group');

  return params.toString();
}

export function groupByPeriod(records: ResultRecord[]): Array<{ key: string; label: string; records: ResultRecord[] }> {
  const groups = new Map<string, ResultRecord[]>();

  for (const record of records) {
    const key = resultPeriodLabel(record);
    const bucket = groups.get(key);
    if (bucket) bucket.push(record);
    else groups.set(key, [record]);
  }

  return [...groups.entries()]
    .map(([key, group]) => ({ key, label: key, records: group }))
    .sort((a, b) => collator.compare(a.label, b.label));
}

export function describeFilters(filters: ResultFilters): string {
  const parts: string[] = [];
  if (filters.q.trim()) parts.push(`“${filters.q.trim()}”`);
  if (filters.year !== 'all') parts.push(filters.year);
  if (filters.semester !== 'all') parts.push(filters.semester);
  if (filters.assessment !== 'all') parts.push(filters.assessment);
  if (filters.verification !== 'all') parts.push(filters.verification === 'needs_review' ? 'held for review' : 'validated');
  if (filters.source !== 'all') parts.push(filters.source === 'available' ? 'source available' : 'source unavailable');
  return parts.join(' · ');
}

export function isSemesterMismatchRecord(record: ResultRecord): boolean {
  return isSemesterMismatch(record);
}

export function availableProgrammes(records: ResultRecord[]): ResultRecord['programmeFamily'][] {
  return [...new Set(records.map((record) => record.programmeFamily))];
}

export function secondaryFilterCount(filters: ResultFilters): number {
  return [filters.verification !== 'all', filters.source !== 'all'].filter(Boolean).length;
}