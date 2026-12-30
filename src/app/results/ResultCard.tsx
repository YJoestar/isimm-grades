'use client';

import Link from 'next/link';
import { ChevronDown, FileText } from 'lucide-react';
import {
  isSemesterMismatch,
  programmeLabel,
  resultPeriodLabel,
  type ResultRecord,
} from '@/data/archive';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { ResultDetails } from '@/components/ResultDetails';
import { renderMark } from './ResultRow';
import styles from './results.module.css';

interface ResultCardProps {
  record: ResultRecord;
  expanded: boolean;
  onToggle: () => void;
  d: Dictionary;
}

export function ResultCard({ record, expanded, onToggle, d }: ResultCardProps) {
  const detailId = `result-card-${record.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  const subject = record.subject ?? d.results.panel.notStated;
  const programme = programmeLabel(record.programmeFamily, d);
  const level = record.level ?? d.results.panel.notStated;
  const assessment = record.assessment ?? d.results.panel.notStated;
  const period = resultPeriodLabel(record);
  const nonNumeric = record.gradeKind !== 'numeric';
  const held = record.reviewStatus === 'needs_review';
  const mismatch = isSemesterMismatch(record);

  return (
    <li className={`${styles.mobileItem} ${expanded ? styles.mobileItemExpanded : ''}`}>
      <div className={styles.mobileMain}>
        <div className={styles.mobileTop}>
          <div className={styles.mobileTitleWrap}>
            <h3 className={styles.mobileSubject}>{subject}</h3>
            <p className={styles.mobileSubline}>
              <span>{assessment}</span>
              <span aria-hidden="true">·</span>
              <span>{level}</span>
            </p>
          </div>
          <div className={styles.mobileScoreWrap}>
            <div className={styles.mobileResult} data-kind={record.gradeKind}>
              {renderMark(record, d)}
            </div>
            {nonNumeric && (
              <span className={styles.kindTag}>{d.results.kind[record.gradeKind]}</span>
            )}
          </div>
        </div>

        <p className={styles.mobileContext}>
          <span>{programme}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular">{period}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular">
            {d.results.pageRowShort
              .replace('{page}', String(record.page))
              .replace('{row}', String(record.row))}
          </span>
        </p>

        {(held || mismatch) && (
          <div className={styles.mobileTags}>
            {held && <span className={styles.reviewTag}>{d.results.resultHeld}</span>}
            {mismatch && <span className={styles.periodNote}>{d.results.periodMismatch}</span>}
          </div>
        )}

        <div className={styles.mobileActions}>
          {record.sourceAvailable ? (
            <Link href={record.sourceRecordUrl} className={styles.mobileSourceLink}>
              <FileText size={14} aria-hidden="true" />
              <span>{d.results.sourceRecord}</span>
            </Link>
          ) : (
            <span className={styles.sourceUnavailable}>
              <FileText size={14} aria-hidden="true" />
              <span>{d.results.sourceUnavailable}</span>
            </span>
          )}
          <button
            type="button"
            className={styles.detailsButton}
            aria-expanded={expanded}
            aria-controls={detailId}
            aria-label={`${expanded ? d.results.hideDetails : d.results.details}: ${subject}`}
            onClick={onToggle}
          >
            <span>{expanded ? d.results.hideDetails : d.results.details}</span>
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={`${styles.chevron} ${expanded ? styles.chevronOpen : ''}`}
            />
          </button>
        </div>
      </div>

      {expanded && (
        <div id={detailId} className={styles.mobileDetails}>
          <ResultDetails record={record} />
        </div>
      )}
    </li>
  );
}
