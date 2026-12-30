'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
  SearchX,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { programmeLabel, type ResultRecord } from '@/data/archive';
import { useSettings } from '@/components/SettingsProvider';
import { FiltersPanel } from '@/components/FiltersPanel';
import { ResultRow } from './ResultRow';
import { ResultCard } from './ResultCard';
import {
  availableAssessments,
  availableProgrammes,
  availableSemesters,
  availableYears,
  buildResultQuery,
  emptyResultFilters,
  filterResults,
  groupByPeriod,
  hasActiveFilters,
  paginateResults,
  readResultState,
  resultPageSizes,
  secondaryFilterCount,
  sortResults,
  type ResultFilters,
  type ResultPageSize,
  type ResultSort,
  type ResultSortKey,
} from '@/lib/results/search';
import styles from './results.module.css';

const desktopQuery = '(min-width: 901px)';

function useDesktop(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(desktopQuery);
      query.addEventListener('change', onChange);
      return () => query.removeEventListener('change', onChange);
    },
    () => window.matchMedia(desktopQuery).matches,
    () => true,
  );
}

interface SortButtonProps {
  label: string;
  columnKey: ResultSortKey;
  sort: ResultSort;
  onSort: (key: ResultSortKey) => void;
  align?: 'left' | 'right';
  d: ReturnType<typeof useSettings>['dictionary'];
}

function SortButton({
  label,
  columnKey,
  sort,
  onSort,
  align = 'left',
  d,
}: SortButtonProps) {
  const active = sort.key === columnKey;

  return (
    <button
      type="button"
      className={`${styles.sortButton} ${align === 'right' ? styles.sortRight : ''} ${
        active ? styles.sortActive : ''
      }`}
      onClick={() => onSort(columnKey)}
      aria-label={
        active
          ? `${label}: ${sort.dir === 'asc' ? d.results.sortDesc : d.results.sortAsc}`
          : `${label}: ${d.results.sortAsc}`
      }
    >
      <span>{label}</span>
      {active ? (
        sort.dir === 'asc' ? (
          <ArrowUp size={13} aria-hidden="true" />
        ) : (
          <ArrowDown size={13} aria-hidden="true" />
        )
      ) : (
        <ArrowUpDown size={13} className={styles.sortIdle} aria-hidden="true" />
      )}
    </button>
  );
}

export function ResultsClient({ records }: { records: ResultRecord[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const { dictionary: d } = useSettings();
  const desktop = useDesktop();

  const base = useMemo(() => readResultState(params), [params]);
  const [draftQ, setDraftQ] = useState(base.filters.q);
  const [syncedQ, setSyncedQ] = useState(base.filters.q);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const currentState = useMemo(
    () => ({
      filters: { ...base.filters, q: draftQ },
      sort: base.sort,
      page: base.page,
      pageSize: base.pageSize,
      groupBy: base.groupBy,
    }),
    [base, draftQ],
  );

  const commit = useCallback(
    (patch: {
      filters?: ResultFilters;
      sort?: ResultSort;
      page?: number;
      pageSize?: ResultPageSize;
      groupBy?: boolean;
    }) => {
      const next = {
        filters: patch.filters ?? currentState.filters,
        sort: patch.sort ?? base.sort,
        page: patch.page ?? 1,
        pageSize: patch.pageSize ?? base.pageSize,
        groupBy: patch.groupBy ?? base.groupBy,
      };
      const query = buildResultQuery(params.toString(), next);
      setExpandedId(null);
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [base.groupBy, base.pageSize, base.sort, currentState, params, pathname, router],
  );

  const activeFilters = useMemo<ResultFilters>(
    () => ({ ...base.filters, q: draftQ }),
    [base.filters, draftQ],
  );

  const urlQ = params.get('q') ?? '';
  if (urlQ !== syncedQ) {
    setSyncedQ(urlQ);
    setDraftQ(urlQ);
  }

  const filtered = useMemo(() => filterResults(records, activeFilters), [records, activeFilters]);
  const sorted = useMemo(() => sortResults(filtered, base.sort), [filtered, base.sort]);
  const paginated = useMemo(
    () => paginateResults(sorted, base.page, base.pageSize),
    [sorted, base.page, base.pageSize],
  );
  const groups = useMemo(
    () => (base.groupBy ? groupByPeriod(paginated.items) : []),
    [base.groupBy, paginated.items],
  );

  const years = useMemo(() => availableYears(records), [records]);
  const semesters = useMemo(() => availableSemesters(records), [records]);
  const assessments = useMemo(() => availableAssessments(records), [records]);
  const programmes = useMemo(() => availableProgrammes(records), [records]);

  const yearSpan =
    years.length === 0
      ? null
      : years.length === 1
        ? years[0]
        : `${years[0]} – ${years[years.length - 1]}`;

  const programmeNames = programmes
    .filter((p) => p !== 'other')
    .map((p) => programmeLabel(p, d));

  useEffect(() => {
    const query = buildResultQuery(params.toString(), currentState);
    if (query === params.toString()) return;
    const timer = window.setTimeout(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [currentState, params, pathname, router]);

  useEffect(() => {
    if (!filtersOpen || !desktop) return;
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (
        target &&
        !popoverRef.current?.contains(target) &&
        !filterButtonRef.current?.contains(target)
      ) {
        setFiltersOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFiltersOpen(false);
        filterButtonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [filtersOpen, desktop]);

  useEffect(() => {
    if (!filtersOpen || !desktop) return;
    const timer = window.setTimeout(() => {
      popoverRef.current?.querySelector<HTMLElement>('select, button')?.focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [filtersOpen, desktop]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onClose = () => setMobileFiltersOpen(false);
    dialog.addEventListener('close', onClose);
    return () => dialog.removeEventListener('close', onClose);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (mobileFiltersOpen && !dialog.open) dialog.showModal();
    else if (!mobileFiltersOpen && dialog.open) dialog.close();
  }, [mobileFiltersOpen]);

  const updateFilters = (next: ResultFilters) => commit({ filters: next, page: 1 });
  const resetFilters = () => {
    setDraftQ('');
    commit({ filters: emptyResultFilters, page: 1 });
  };
  const clearSearch = () => {
    setDraftQ('');
    commit({ filters: { ...activeFilters, q: '' }, page: 1 });
  };

  const handleSort = (key: ResultSortKey) => {
    const nextDir: ResultSort['dir'] =
      base.sort.key === key ? (base.sort.dir === 'asc' ? 'desc' : 'asc') : 'asc';
    commit({ sort: { key, dir: nextDir }, page: 1 });
  };

  const sortAria = (key: ResultSortKey) =>
    base.sort.key === key ? (base.sort.dir === 'asc' ? 'ascending' : 'descending') : undefined;

  const chips = useMemo(() => {
    const items: Array<{ key: string; label: string; clear: () => void }> = [];
    if (draftQ.trim()) {
      items.push({
        key: 'q',
        label: `“${draftQ.trim()}”`,
        clear: () => {
          setDraftQ('');
          commit({ filters: { ...activeFilters, q: '' }, page: 1 });
        },
      });
    }
    if (activeFilters.year !== 'all') {
      items.push({
        key: 'year',
        label: activeFilters.year,
        clear: () => commit({ filters: { ...activeFilters, year: 'all' }, page: 1 }),
      });
    }
    if (activeFilters.semester !== 'all') {
      items.push({
        key: 'semester',
        label: activeFilters.semester,
        clear: () => commit({ filters: { ...activeFilters, semester: 'all' }, page: 1 }),
      });
    }
    if (activeFilters.assessment !== 'all') {
      items.push({
        key: 'assessment',
        label: activeFilters.assessment,
        clear: () => commit({ filters: { ...activeFilters, assessment: 'all' }, page: 1 }),
      });
    }
    if (activeFilters.verification !== 'all') {
      items.push({
        key: 'verification',
        label:
          activeFilters.verification === 'needs_review'
            ? d.results.resultHeld
            : d.results.resultValidated,
        clear: () => commit({ filters: { ...activeFilters, verification: 'all' }, page: 1 }),
      });
    }
    if (activeFilters.source !== 'all') {
      items.push({
        key: 'source',
        label:
          activeFilters.source === 'available'
            ? d.results.filterSourceAvailable
            : d.results.filterSourceUnavailable,
        clear: () => commit({ filters: { ...activeFilters, source: 'all' }, page: 1 }),
      });
    }
    return items;
  }, [activeFilters, commit, d, draftQ]);

  const activeCount = chips.length;
  const extraCount = secondaryFilterCount(activeFilters);
  const countLabel = (count: number) =>
    count === 1
      ? d.results.countSingular.replace('{count}', String(count))
      : d.results.countPlural.replace('{count}', String(count));

  const rangeText =
    paginated.total === 0
      ? countLabel(0)
      : d.results.countFiltered
          .replace('{start}', String(paginated.start))
          .replace('{end}', String(paginated.end))
          .replace('{total}', String(paginated.total));

  const showResultsCta =
    paginated.total === 1
      ? d.results.countResultSingular
      : d.results.countResults.replace('{count}', String(paginated.total));

  const toggleDetails = (id: string) =>
    setExpandedId((current) => (current === id ? null : id));

  const hasFilters = hasActiveFilters(activeFilters);

  return (
    <div className={`mark-container ${styles.page}`}>
      <header className={styles.pageHead}>
        <div className={styles.titleBlock}>
          <h1 className={styles.title}>{d.results.title}</h1>
          <p className={styles.intro}>{d.results.intro}</p>
        </div>

        {(yearSpan || programmeNames.length > 0 || records.length > 0) && (
          <dl className={styles.contextBar}>
            {programmeNames.length > 0 && (
              <div className={styles.contextItem}>
                <dt>{d.results.contextProgrammes}</dt>
                <dd>{programmeNames.join(' · ')}</dd>
              </div>
            )}
            {yearSpan && (
              <div className={styles.contextItem}>
                <dt>{d.results.contextYears}</dt>
                <dd className="tabular">{yearSpan}</dd>
              </div>
            )}
            <div className={styles.contextItem}>
              <dt>{d.results.resultsHeading}</dt>
              <dd className="tabular">{countLabel(records.length)}</dd>
            </div>
          </dl>
        )}

        <div className={styles.sampleBanner} role="note">
          <span className={styles.sampleDot} aria-hidden="true" />
          <p>
            <strong>{d.results.sampleBadge}:</strong> {d.results.sampleNote}
          </p>
        </div>
      </header>

      <section className={styles.ledger} aria-labelledby="results-heading">
        <div className={styles.toolbar}>
          <div className={styles.searchWrap}>
            <Search size={16} className={styles.searchIcon} aria-hidden="true" />
            <label htmlFor="results-search" className="visually-hidden">
              {d.results.searchLabel}
            </label>
            <input
              id="results-search"
              type="search"
              value={draftQ}
              placeholder={d.results.searchPlaceholder}
              autoComplete="off"
              className={styles.searchInput}
              onChange={(event) => setDraftQ(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  commit({ filters: { ...activeFilters, q: draftQ }, page: 1 });
                }
              }}
            />
            {draftQ && (
              <button
                type="button"
                className={styles.searchClear}
                onClick={clearSearch}
                aria-label={d.results.searchClear}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className={styles.inlineFilters}>
            <label className="visually-hidden" htmlFor="inline-year">
              {d.results.filterYear}
            </label>
            <select
              id="inline-year"
              className={styles.filterSelect}
              value={activeFilters.year}
              onChange={(event) => updateFilters({ ...activeFilters, year: event.target.value })}
            >
              <option value="all">{d.results.filterAllYears}</option>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>

            <label className="visually-hidden" htmlFor="inline-semester">
              {d.results.filterSemester}
            </label>
            <select
              id="inline-semester"
              className={styles.filterSelect}
              value={activeFilters.semester}
              onChange={(event) =>
                updateFilters({ ...activeFilters, semester: event.target.value })
              }
            >
              <option value="all">{d.results.filterAllSemesters}</option>
              {semesters.map((semester) => (
                <option key={semester} value={semester}>
                  {semester}
                </option>
              ))}
            </select>

            <label className="visually-hidden" htmlFor="inline-assessment">
              {d.results.filterAssessmentFull}
            </label>
            <select
              id="inline-assessment"
              className={styles.filterSelect}
              value={activeFilters.assessment}
              onChange={(event) =>
                updateFilters({ ...activeFilters, assessment: event.target.value })
              }
            >
              <option value="all">{d.results.filterAllAssessments}</option>
              {assessments.map((assessment) => (
                <option key={assessment} value={assessment}>
                  {assessment}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.toolbarRight}>
            <div className={styles.moreWrap}>
              <button
                ref={filterButtonRef}
                type="button"
                className={styles.filtersButton}
                aria-expanded={desktop ? filtersOpen : mobileFiltersOpen}
                aria-controls={desktop ? 'results-filters-popover' : 'results-filters-dialog'}
                onClick={() => {
                  if (desktop) setFiltersOpen((open) => !open);
                  else setMobileFiltersOpen(true);
                }}
              >
                <SlidersHorizontal size={15} aria-hidden="true" />
                <span className={styles.desktopLabel}>{d.results.moreFilters}</span>
                <span className={styles.mobileLabel}>{d.results.filters}</span>
                {(desktop ? extraCount : activeCount) > 0 && (
                  <span
                    className={styles.filterBadge}
                    aria-label={d.results.filterCount.replace(
                      '{count}',
                      String(desktop ? extraCount : activeCount),
                    )}
                  >
                    {desktop ? extraCount : activeCount}
                  </span>
                )}
              </button>

              {desktop && (
                <div
                  id="results-filters-popover"
                  ref={popoverRef}
                  className={styles.popover}
                  hidden={!filtersOpen}
                  role="group"
                  aria-labelledby="results-filter-title-desktop"
                >
                  <div className={styles.popoverHead}>
                    <h2 id="results-filter-title-desktop">{d.results.moreFilters}</h2>
                    <button
                      type="button"
                      className={styles.popoverClose}
                      onClick={() => {
                        setFiltersOpen(false);
                        filterButtonRef.current?.focus();
                      }}
                      aria-label={d.nav.closeMenu}
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  </div>
                  <FiltersPanel
                    filters={activeFilters}
                    years={years}
                    semesters={semesters}
                    assessments={assessments}
                    onChange={updateFilters}
                    onReset={resetFilters}
                    idPrefix="desktop"
                    mode="secondary"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {chips.length > 0 && (
          <div className={styles.activeBar} role="group" aria-label={d.results.activeFiltersLabel}>
            {chips.map((chip) => (
              <span key={chip.key} className={styles.chip}>
                <span>{chip.label}</span>
                <button
                  type="button"
                  onClick={chip.clear}
                  aria-label={`${d.results.clearFilters}: ${chip.label}`}
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </span>
            ))}
            <button type="button" className={styles.clearAll} onClick={resetFilters}>
              {d.results.clearAll}
            </button>
          </div>
        )}

        <div className={styles.metaBar}>
          <div className={styles.metaLeft}>
            <h2 id="results-heading" className={styles.sectionHeading}>
              {d.results.resultsHeading}
            </h2>
            <p className={styles.resultsCount} aria-live="polite">
              {rangeText}
            </p>
          </div>

          {paginated.total > 0 && (
            <div className={styles.viewToggle} role="group" aria-label={d.results.viewLabel}>
              <button
                type="button"
                aria-pressed={base.groupBy}
                onClick={() => commit({ groupBy: true, page: 1 })}
              >
                {d.results.grouped}
              </button>
              <button
                type="button"
                aria-pressed={!base.groupBy}
                onClick={() => commit({ groupBy: false, page: 1 })}
              >
                {d.results.flat}
              </button>
            </div>
          )}
        </div>

        {paginated.total === 0 ? (
          <div className={styles.empty}>
            <SearchX size={24} className={styles.emptyIcon} aria-hidden="true" />
            <h3>{hasFilters ? d.results.emptyTitle : d.results.emptyFirstTitle}</h3>
            <p>{hasFilters ? d.results.emptyBody : d.results.emptyFirstBody}</p>
            <div className={styles.emptyActions}>
              {hasFilters ? (
                <button
                  type="button"
                  className="mark-button mark-button--primary"
                  onClick={resetFilters}
                >
                  {d.results.clearFilters}
                </button>
              ) : (
                <Link href="/archive" className="mark-button mark-button--primary">
                  {d.nav.archive}
                </Link>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <caption className="visually-hidden">
                  {d.results.resultsHeading} — {countLabel(paginated.total)}
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className={styles.colSubject} aria-sort={sortAria('subject')}>
                      <SortButton
                        label={d.results.sort.subject}
                        columnKey="subject"
                        sort={base.sort}
                        onSort={handleSort}
                        d={d}
                      />
                    </th>
                    <th
                      scope="col"
                      className={styles.colAssessment}
                      aria-sort={sortAria('assessment')}
                    >
                      <SortButton
                        label={d.results.sort.assessment}
                        columnKey="assessment"
                        sort={base.sort}
                        onSort={handleSort}
                        d={d}
                      />
                    </th>
                    <th scope="col" className={styles.colPeriod} aria-sort={sortAria('period')}>
                      <SortButton
                        label={d.results.sort.period}
                        columnKey="period"
                        sort={base.sort}
                        onSort={handleSort}
                        d={d}
                      />
                    </th>
                    <th scope="col" className={styles.colResult} aria-sort={sortAria('result')}>
                      <SortButton
                        label={d.results.sort.result}
                        columnKey="result"
                        sort={base.sort}
                        onSort={handleSort}
                        align="right"
                        d={d}
                      />
                    </th>
                    <th scope="col" className={styles.colSource} aria-sort={sortAria('source')}>
                      <SortButton
                        label={d.results.sort.source}
                        columnKey="source"
                        sort={base.sort}
                        onSort={handleSort}
                        d={d}
                      />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {base.groupBy
                    ? groups.flatMap((group) => [
                        <tr key={`group-${group.key}`} className={styles.groupRow}>
                          <th colSpan={5} scope="colgroup">
                            <div className={styles.groupInner}>
                              <span className="tabular">{group.label}</span>
                              <span className={`${styles.groupCount} tabular`}>
                                {countLabel(group.records.length)}
                              </span>
                            </div>
                          </th>
                        </tr>,
                        ...group.records.map((record) => (
                          <ResultRow
                            key={record.id}
                            record={record}
                            expanded={expandedId === record.id}
                            onToggle={() => toggleDetails(record.id)}
                            d={d}
                          />
                        )),
                      ])
                    : paginated.items.map((record) => (
                        <ResultRow
                          key={record.id}
                          record={record}
                          expanded={expandedId === record.id}
                          onToggle={() => toggleDetails(record.id)}
                          d={d}
                        />
                      ))}
                </tbody>
              </table>
            </div>

            <div className={styles.mobileListWrap}>
              {base.groupBy ? (
                groups.map((group) => (
                  <div key={`mgroup-${group.key}`} className={styles.mobileGroup}>
                    <div className={styles.mobileGroupHead}>
                      <span className="tabular">{group.label}</span>
                      <span className={`${styles.groupCount} tabular`}>
                        {countLabel(group.records.length)}
                      </span>
                    </div>
                    <ul className={styles.mobileList}>
                      {group.records.map((record) => (
                        <ResultCard
                          key={record.id}
                          record={record}
                          expanded={expandedId === record.id}
                          onToggle={() => toggleDetails(record.id)}
                          d={d}
                        />
                      ))}
                    </ul>
                  </div>
                ))
              ) : (
                <ul className={styles.mobileList}>
                  {paginated.items.map((record) => (
                    <ResultCard
                      key={record.id}
                      record={record}
                      expanded={expandedId === record.id}
                      onToggle={() => toggleDetails(record.id)}
                      d={d}
                    />
                  ))}
                </ul>
              )}
            </div>

            <nav className={styles.pagination} aria-label={d.results.paginationLabel}>
              <p className={`${styles.paginationRange} tabular`}>{rangeText}</p>

              <div className={styles.paginationControls}>
                <button
                  type="button"
                  className={styles.pageButton}
                  onClick={() => commit({ page: Math.max(1, paginated.page - 1) })}
                  disabled={paginated.page <= 1}
                >
                  <ChevronLeft size={15} aria-hidden="true" />
                  <span>{d.results.pagination.previous}</span>
                </button>
                <span className={`${styles.pageStatus} tabular`} aria-live="polite">
                  <span className={styles.desktopLabel}>
                    {d.results.pagination.page
                      .replace('{page}', String(paginated.page))
                      .replace('{totalPages}', String(paginated.totalPages))}
                  </span>
                  <span className={styles.mobileLabel}>
                    {d.results.pagination.pageShort
                      .replace('{page}', String(paginated.page))
                      .replace('{totalPages}', String(paginated.totalPages))}
                  </span>
                </span>
                <button
                  type="button"
                  className={styles.pageButton}
                  onClick={() => commit({ page: Math.min(paginated.totalPages, paginated.page + 1) })}
                  disabled={paginated.page >= paginated.totalPages}
                >
                  <span>{d.results.pagination.next}</span>
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              </div>

              <label className={styles.pageSize}>
                <span>{d.results.pagination.rowsPerPage}</span>
                <select
                  value={base.pageSize}
                  onChange={(event) =>
                    commit({ pageSize: Number(event.target.value) as ResultPageSize, page: 1 })
                  }
                >
                  {resultPageSizes.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </nav>
          </>
        )}
      </section>

      <p className={styles.disclaimer}>{d.results.disclaimer}</p>

      <dialog
        ref={dialogRef}
        id="results-filters-dialog"
        className={styles.filterDialog}
        aria-labelledby="results-filter-title-mobile"
        onClick={(event) => {
          if (event.target === event.currentTarget) setMobileFiltersOpen(false);
        }}
      >
        <div className={styles.dialogInner}>
          <div className={styles.dialogHandle} aria-hidden="true" />
          <div className={styles.dialogHead}>
            <h2 id="results-filter-title-mobile">{d.results.filters}</h2>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              aria-label={d.nav.closeMenu}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className={styles.dialogBody}>
            <FiltersPanel
              filters={activeFilters}
              years={years}
              semesters={semesters}
              assessments={assessments}
              onChange={updateFilters}
              onReset={resetFilters}
              idPrefix="mobile"
              mode="all"
              showReset={false}
            />
          </div>
          <div className={styles.dialogFoot}>
            <button type="button" className={styles.dialogClear} onClick={resetFilters}>
              {d.results.clearAll}
            </button>
            <button
              type="button"
              className={styles.dialogApply}
              onClick={() => setMobileFiltersOpen(false)}
            >
              {showResultsCta}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
