'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { SlidersHorizontal } from 'lucide-react';
import { useSettings } from '@/components/SettingsProvider';
import {
  programmeFamilies,
  programmeLabel,
  syntheticDocuments,
  type CoreProgrammeFamily,
  type DocumentStatus,
} from '@/data/archive';
import { collectedLevels, filterDocuments } from '@/lib/archive/search';
import styles from './archive.module.css';

const statuses: DocumentStatus[] = [
  'active',
  'review_required',
  'inaccessible',
  'removed',
  'unsupported',
];

function isProgramme(value: string | null): value is CoreProgrammeFamily {
  return Boolean(value && programmeFamilies.includes(value as CoreProgrammeFamily));
}

function isStatus(value: string | null): value is DocumentStatus {
  return Boolean(value && statuses.includes(value as DocumentStatus));
}

function statusBadgeClass(status: DocumentStatus): string {
  switch (status) {
    case 'active':
      return 'mark-badge mark-badge--success';
    case 'review_required':
      return 'mark-badge mark-badge--warning';
    case 'inaccessible':
    case 'removed':
    case 'unsupported':
      return 'mark-badge mark-badge--danger';
  }
}

export function ArchiveClient() {
  const { dictionary: d } = useSettings();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const q = params.get('q') ?? '';
  const programmeParam = params.get('programme');
  const level = params.get('level') ?? '';
  const statusParam = params.get('status');

  const programme: CoreProgrammeFamily | 'all' = isProgramme(programmeParam) ? programmeParam : 'all';
  const status: DocumentStatus | 'all' = isStatus(statusParam) ? statusParam : 'all';

  const [draftQ, setDraftQ] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const visibleQuery = draftQ ?? q;

  const levels = useMemo(() => collectedLevels(syntheticDocuments), []);
  const results = useMemo(
    () => filterDocuments(syntheticDocuments, { q, programme, level, status }),
    [q, programme, level, status],
  );

  function updateParams(next: Record<string, string>) {
    const search = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(next)) {
      if (value && value !== 'all') search.set(key, value);
      else search.delete(key);
    }
    const query = search.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  function onSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateParams({ q: visibleQuery.trim() });
    setDraftQ(null);
  }

  function onFilterChange(key: 'programme' | 'level' | 'status', value: string) {
    updateParams({ [key]: value });
  }

  function resetFilters() {
    setDraftQ(null);
    router.replace(pathname, { scroll: false });
  }

  const countText = (results.length === 1 ? d.archive.resultCount : d.archive.resultCountPlural)
    .replace('{count}', String(results.length));

  const emptyVariant =
    status === 'inaccessible'
      ? 'inaccessible'
      : status === 'removed' || status === 'unsupported'
        ? 'stale'
        : 'noMatch';

  const emptyTitle =
    emptyVariant === 'inaccessible'
      ? d.archive.emptyInaccessible
      : emptyVariant === 'stale'
        ? d.archive.emptyStale
        : d.archive.emptyNoMatch;
  const emptyBody =
    emptyVariant === 'inaccessible'
      ? d.archive.emptyInaccessibleBody
      : emptyVariant === 'stale'
        ? d.archive.emptyStaleBody
        : d.archive.emptyNoMatchBody;

  return (
    <div className={`mark-container ${styles.page}`}>
      <div className={styles.head}>
        <h1 className={styles.title}>{d.archive.title}</h1>
        <p className={styles.intro}>{d.archive.intro}</p>
      </div>

      <form className={styles.searchField} onSubmit={onSearch} role="search">
        <label htmlFor="archive-q" className="mark-label">
          {d.archive.searchLabel}
        </label>
        <div className={styles.searchRow}>
          <input
            id="archive-q"
            type="search"
            className="mark-input"
            placeholder={d.archive.searchPlaceholder}
            value={visibleQuery}
            onChange={(e) => setDraftQ(e.target.value)}
            autoComplete="off"
          />
          <button type="submit" className="mark-button mark-button--primary">
            {d.archive.submit}
          </button>
        </div>
      </form>

      <button
        type="button"
        className={`mark-button mark-button--secondary ${styles.filterToggle}`}
        aria-expanded={filtersOpen}
        aria-controls="archive-filters"
        onClick={() => setFiltersOpen((open) => !open)}
      >
        <SlidersHorizontal size={16} aria-hidden="true" />
        {filtersOpen ? d.archive.closeFilters : d.archive.openFilters}
      </button>

      <div className={styles.layout}>
        <aside id="archive-filters" className={styles.filters} data-open={filtersOpen}>
          <h2 className={styles.filtersTitle}>{d.archive.filtersHeading}</h2>

          <div className={styles.field}>
            <label htmlFor="filter-programme" className="mark-label">
              {d.archive.programmeLabel}
            </label>
            <select
              id="filter-programme"
              className="mark-select"
              value={programme}
              onChange={(e) => onFilterChange('programme', e.target.value)}
            >
              <option value="all">{d.archive.all}</option>
              {programmeFamilies.map((family) => (
                <option key={family} value={family}>
                  {programmeLabel(family, d)}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor="filter-level" className="mark-label">
              {d.archive.levelLabel}
            </label>
            <select
              id="filter-level"
              className="mark-select"
              value={level}
              onChange={(e) => onFilterChange('level', e.target.value)}
            >
              <option value="">{d.archive.all}</option>
              {levels.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className={styles.field}>
            <label htmlFor="filter-status" className="mark-label">
              {d.archive.statusLabel}
            </label>
            <select
              id="filter-status"
              className="mark-select"
              value={status}
              onChange={(e) => onFilterChange('status', e.target.value)}
            >
              <option value="all">{d.archive.all}</option>
              {statuses.map((item) => (
                <option key={item} value={item}>
                  {d.archive.status[item]}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className="mark-button mark-button--quiet"
            onClick={resetFilters}
          >
            {d.archive.reset}
          </button>
        </aside>

        <section aria-labelledby="results-heading">
          <div className={styles.resultHead}>
            <h2 id="results-heading" className={styles.resultsTitle}>
              {d.archive.resultsHeading}
            </h2>
            <span className={styles.count}>{countText}</span>
          </div>

          {results.length === 0 ? (
            <div className={styles.empty} role="status">
              <h3 className={styles.emptyTitle}>{emptyTitle}</h3>
              <p className={styles.emptyBody}>{emptyBody}</p>
              <button
                type="button"
                className="mark-button mark-button--secondary"
                onClick={resetFilters}
              >
                {d.archive.reset}
              </button>
              <div className={styles.emptyReasons}>
                <p className={styles.emptyReason}>
                  <strong>{d.archive.emptyNotIndexed}:</strong> {d.archive.emptyNotIndexedBody}
                </p>
                <p className={styles.emptyReason}>
                  <strong>{d.archive.emptyInaccessible}:</strong> {d.archive.emptyInaccessibleBody}
                </p>
                <p className={styles.emptyReason}>
                  <strong>{d.archive.emptyStale}:</strong> {d.archive.emptyStaleBody}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className={`mark-table-wrap ${styles.desktopTable}`}>
                <table className="mark-table">
                  <thead>
                    <tr>
                      <th scope="col">{d.archive.colDocument}</th>
                      <th scope="col">{d.archive.colContext}</th>
                      <th scope="col">{d.archive.colMetadata}</th>
                      <th scope="col">{d.archive.colStatus}</th>
                      <th scope="col">{d.archive.colAction}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((doc) => (
                      <tr key={doc.id}>
                        <td>
                          <Link href={`/documents/${doc.id}`} className={styles.documentName}>
                            {doc.fileName}
                          </Link>
                          <div className={`mono ${styles.documentMeta}`}>{doc.versionHash}</div>
                        </td>
                        <td>
                          <div className={styles.contextLine}>
                            {programmeLabel(doc.programmeFamily.value, d)}
                          </div>
                          <div className={styles.metaLine}>
                            {doc.level.value ?? d.archive.notStated}
                          </div>
                        </td>
                        <td>
                          <div>{doc.subject.value ?? d.archive.notStated}</div>
                          <div className={styles.metaLine}>
                            {doc.assessment.value ?? d.archive.notStated}
                          </div>
                        </td>
                        <td>
                          <span className={statusBadgeClass(doc.status)}>
                            {d.archive.status[doc.status]}
                          </span>
                        </td>
                        <td>
                          <Link href={`/documents/${doc.id}`} className="mark-button mark-button--quiet">
                            {d.archive.inspect}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <ul className={styles.mobileRows}>
                {results.map((doc) => (
                  <li key={doc.id} className={styles.mobileRow}>
                    <Link href={`/documents/${doc.id}`} className={styles.documentName}>
                      {doc.fileName}
                    </Link>
                    <dl className={styles.mobileFields}>
                      <div className={styles.mobileField}>
                        <dt>{d.archive.colContext}</dt>
                        <dd>{programmeLabel(doc.programmeFamily.value, d)}</dd>
                      </div>
                      <div className={styles.mobileField}>
                        <dt>{d.archive.levelLabel}</dt>
                        <dd>{doc.level.value ?? d.archive.notStated}</dd>
                      </div>
                      <div className={styles.mobileField}>
                        <dt>{d.archive.colMetadata}</dt>
                        <dd>{doc.subject.value ?? d.archive.notStated}</dd>
                      </div>
                      <div className={styles.mobileField}>
                        <dt>{d.archive.colStatus}</dt>
                        <dd>
                          <span className={statusBadgeClass(doc.status)}>
                            {d.archive.status[doc.status]}
                          </span>
                        </dd>
                      </div>
                    </dl>
                    <Link href={`/documents/${doc.id}`} className="mark-button mark-button--secondary">
                      {d.archive.inspect}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
