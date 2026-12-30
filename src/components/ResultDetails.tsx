'use client';

import Link from 'next/link';
import { AlertTriangle, ExternalLink, FileText, FolderTree, Info } from 'lucide-react';
import { useSettings } from '@/components/SettingsProvider';
import type { Provenance, ResultRecord } from '@/data/archive';
import { isSemesterMismatch } from '@/data/archive';
import styles from './ResultDetails.module.css';

export function ResultDetails({ record }: { record: ResultRecord }) {
  const { dictionary: d, locale } = useSettings();
  const details = d.results.panel;
  const labels: Record<Provenance, string> = {
    pdf_text: details.provenancePdf,
    folder_path: details.provenanceFolder,
    admin_curated: details.provenanceCurated,
    unknown: details.provenanceUnknown,
  };
  const mismatch = isSemesterMismatch(record);
  const lastSync = record.lastIndexedAt
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(record.lastIndexedAt),
      )
    : details.notAvailable;

  return (
    <div className={styles.details}>
      <dl className={styles.grid}>
        <div className={styles.item}>
          <dt>{details.originalFilename}</dt>
          <dd>{record.documentName}</dd>
        </div>
        <div className={styles.item}>
          <dt>{details.contentVersion}</dt>
          <dd>
            <code>{record.versionHash}</code>
          </dd>
        </div>
        <div className={styles.item}>
          <dt>{details.sourceFolder}</dt>
          <dd>{record.sourceFolder}</dd>
        </div>
        <div className={styles.item}>
          <dt>{details.sourcePage}</dt>
          <dd className="tabular">
            {d.results.pageRowShort
              .replace('{page}', String(record.page))
              .replace('{row}', String(record.row))}
          </dd>
        </div>
        <div className={styles.item}>
          <dt>{details.pdfSemester}</dt>
          <dd>{record.declaredSemester ?? details.notStated}</dd>
        </div>
        <div className={styles.item}>
          <dt>{details.folderSemester}</dt>
          <dd>{record.folderSemester ?? details.notStated}</dd>
        </div>
        <div className={styles.item}>
          <dt>{details.lastSync}</dt>
          <dd className="tabular">{lastSync}</dd>
        </div>
        <div className={styles.item}>
          <dt>{details.verification}</dt>
          <dd>
            {record.reviewStatus === 'approved'
              ? details.verificationApproved
              : details.verificationReview}
          </dd>
        </div>
      </dl>

      <div className={styles.provenance}>
        <p className={styles.provenanceTitle}>{details.provenance}</p>
        <ul className={styles.provenanceList}>
          <li>
            <span>{details.level}</span>
            <span>{labels[record.provenance.level]}</span>
          </li>
          <li>
            <span>{details.subject}</span>
            <span>{labels[record.provenance.subject]}</span>
          </li>
          <li>
            <span>{details.assessment}</span>
            <span>{labels[record.provenance.assessment]}</span>
          </li>
          <li>
            <span>{details.pdfSemesterLabel}</span>
            <span>{labels[record.provenance.declaredSemester]}</span>
          </li>
          <li>
            <span>{details.folderSemesterLabel}</span>
            <span>{labels[record.provenance.folderSemester]}</span>
          </li>
          <li>
            <span>{details.academicYearLabel}</span>
            <span>{labels[record.provenance.academicYear]}</span>
          </li>
        </ul>
      </div>

      {mismatch && (
        <div className={styles.notice} role="note">
          <FolderTree size={15} aria-hidden="true" />
          <p>{details.mismatch}</p>
        </div>
      )}

      {!record.sourceAvailable && (
        <div className={`${styles.notice} ${styles.noticeWarn}`} role="note">
          <AlertTriangle size={15} aria-hidden="true" />
          <p>{details.unavailable}</p>
        </div>
      )}

      {!record.lastIndexedAt && (
        <p className={styles.syncNote}>
          <Info size={14} aria-hidden="true" />
          <span>{details.noSync}</span>
        </p>
      )}

      <div className={styles.actions}>
        <Link href={record.sourceRecordUrl} className={styles.primaryLink}>
          <FileText size={14} aria-hidden="true" />
          {details.openRecord}
        </Link>
        {record.sourceUrl ? (
          <a
            href={record.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.secondaryLink}
          >
            {details.openDrive}
            <ExternalLink size={13} aria-hidden="true" />
          </a>
        ) : (
          <span className={styles.mutedLink}>{details.noLiveLink}</span>
        )}
      </div>
    </div>
  );
}
