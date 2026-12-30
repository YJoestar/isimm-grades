'use client';

import { useId } from 'react';
import { RotateCcw } from 'lucide-react';
import { useSettings } from '@/components/SettingsProvider';
import type { ResultFilters } from '@/lib/results/search';
import styles from './FiltersPanel.module.css';

export interface FiltersPanelProps {
  filters: ResultFilters;
  years: string[];
  semesters: string[];
  assessments: string[];
  onChange: (next: ResultFilters) => void;
  onReset: () => void;
  idPrefix: string;
  mode?: 'all' | 'secondary';
  showReset?: boolean;
}

export function FiltersPanel({
  filters,
  years,
  semesters,
  assessments,
  onChange,
  onReset,
  idPrefix,
  mode = 'all',
  showReset = true,
}: FiltersPanelProps) {
  const { dictionary: d } = useSettings();
  const baseId = useId();
  const prefix = `${idPrefix}-${baseId}`;

  function update(patch: Partial<ResultFilters>) {
    onChange({ ...filters, ...patch });
  }

  return (
    <div className={styles.panel}>
      <div className={styles.grid}>
        {mode === 'all' && (
          <>
            <div className={styles.field}>
              <label htmlFor={`${prefix}-year`}>{d.results.filterYear}</label>
              <select
                id={`${prefix}-year`}
                value={filters.year}
                onChange={(event) => update({ year: event.target.value })}
              >
                <option value="all">{d.results.filterAllYears}</option>
                {years.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label htmlFor={`${prefix}-semester`}>{d.results.filterSemester}</label>
              <select
                id={`${prefix}-semester`}
                value={filters.semester}
                onChange={(event) => update({ semester: event.target.value })}
              >
                <option value="all">{d.results.filterAllSemesters}</option>
                {semesters.map((semester) => (
                  <option key={semester} value={semester}>
                    {semester}
                  </option>
                ))}
              </select>
            </div>

            <div className={`${styles.field} ${styles.span2}`}>
              <label htmlFor={`${prefix}-assessment`}>{d.results.filterAssessmentFull}</label>
              <select
                id={`${prefix}-assessment`}
                value={filters.assessment}
                onChange={(event) => update({ assessment: event.target.value })}
              >
                <option value="all">{d.results.filterAllAssessments}</option>
                {assessments.map((assessment) => (
                  <option key={assessment} value={assessment}>
                    {assessment}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}

        <div className={styles.field}>
          <label htmlFor={`${prefix}-verification`}>{d.results.filterVerification}</label>
          <select
            id={`${prefix}-verification`}
            value={filters.verification}
            onChange={(event) =>
              update({ verification: event.target.value as ResultFilters['verification'] })
            }
          >
            <option value="all">{d.results.filterAllStates}</option>
            <option value="approved">{d.results.resultValidated}</option>
            <option value="needs_review">{d.results.resultHeld}</option>
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor={`${prefix}-source`}>{d.results.filterSource}</label>
          <select
            id={`${prefix}-source`}
            value={filters.source}
            onChange={(event) => update({ source: event.target.value as ResultFilters['source'] })}
          >
            <option value="all">{d.results.filterAllSources}</option>
            <option value="available">{d.results.filterSourceAvailable}</option>
            <option value="unavailable">{d.results.filterSourceUnavailable}</option>
          </select>
        </div>
      </div>

      <p className={styles.hint}>{d.results.filterHint}</p>

      {showReset && (
        <div className={styles.actions}>
          <button type="button" className={styles.reset} onClick={onReset}>
            <RotateCcw size={14} aria-hidden="true" />
            {d.results.clearFilters}
          </button>
        </div>
      )}
    </div>
  );
}
