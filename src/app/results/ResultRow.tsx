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
import styles from './results.module.css';

export function renderMark(record: ResultRecord, d: Dictionary) {
  const kind = d.results.kind[record.gradeKind];

  if (record.gradeKind === 'blank') {
    return (
      <>
        <span aria-hidden="true">—</span>
        <span className="visually-hidden">{kind}</span>
      </>
    );
  }

  if (record.gradeKind !== 'numeric') {
    return (
      <>
        {record.gradeRaw}
        <span className="visually-hidden">{` (${kind})`}</span>
      </>
    );
  }

  return record.gradeRaw;
}

interface ResultRowProps {
  record: ResultRecord;
  expanded: boolean;
  onToggle: () => void;
  d: Dictionary;
}

export function ResultRow({ record, expanded, onToggle, d }: ResultRowProps) {
  const detailId = `result-details-${record.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
  const subject = record.subject ?? d.results.panel.notStated;
  const programme = programmeLabel(record.programmeFamily, d);
  const level = record.level ?? d.results.panel.notStated;
  const assessment = record.assessment ?? d.results.panel.notStated;
  const period = resultPeriodLabel(record);
  const nonNumeric = record.gradeKind !== 'numeric';
  const held = record.reviewStatus === 'needs_review';
  const mismatch = isSemesterMismatch(record);

  return (
    <>
      <tr className={`${styles.row} ${expanded ? styles.rowExpanded : ''}`}>
        <td className={styles.colSubject}>
          <div className={styles.subject}>{subject}</div>
          <div className={styles.subjectMeta}>
            {programme} · {level}
          </div>
        </td>
        <td className={styles.colAssessment}>
          <span className={styles.assessment}>{assessment}</span>
        </td>
        <td className={styles.colPeriod}>
          <div className={styles.period}>
            {record.academicYear ? (
              <>
                <span className={styles.periodYear}>{record.academicYear}</span>
                {record.declaredSemester && (
                  <span className={styles.periodSem}> · {record.declaredSemester}</span>
                )}
              </>
            ) : (
              period
            )}
          </div>
          {mismatch && <div className={styles.periodNote}>{d.results.periodMismatch}</div>}
        </td>
        <td className={styles.colResult}>
          <div className={styles.result} data-kind={record.gradeKind}>
            {renderMark(record, d)}
          </div>
          {(nonNumeric || held) && (
            <div className={styles.resultMeta}>
              {nonNumeric && <span className={styles.kindTag}>{d.results.kind[record.gradeKind]}</span>}
              {held && <span className={styles.reviewTag}>{d.results.resultHeld}</span>}
            </div>
          )}
        </td>
        <td className={styles.colSource}>
          <div className={styles.sourceStack}>
            {record.sourceAvailable ? (
              <Link href={record.sourceRecordUrl} className={styles.sourceLink}>
                <FileText size={14} aria-hidden="true" />
                <span>{record.documentName}</span>
              </Link>
            ) : (
              <span className={styles.sourceUnavailable}>
                <FileText size={14} aria-hidden="true" />
                <span>{d.results.sourceUnavailable}</span>
              </span>
            )}
            <div className={styles.sourceBottom}>
              <span className={styles.sourceMeta}>
                {d.results.pageRowShort
                  .replace('{page}', String(record.page))
                  .replace('{row}', String(record.row))}
              </span>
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
        </td>
      </tr>
      {expanded && (
        <tr className={styles.detailRow}>
          <td colSpan={5}>
            <div id={detailId}>
              <ResultDetails record={record} />
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
