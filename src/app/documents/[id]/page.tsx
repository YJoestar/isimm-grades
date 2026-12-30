'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { useSettings } from '@/components/SettingsProvider';
import {
  getDocumentById,
  programmeLabel,
  type Provenance,
  type ProvenanceField,
} from '@/data/archive';
import styles from './document.module.css';

function provenanceLabel(provenance: Provenance, d: ReturnType<typeof useSettings>['dictionary']): string {
  switch (provenance) {
    case 'pdf_text':
      return d.document.provenancePdf;
    case 'folder_path':
      return d.document.provenanceFolder;
    case 'admin_curated':
      return d.document.provenanceCurated;
    case 'unknown':
      return d.document.provenanceUnknown;
  }
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'active':
      return 'mark-badge mark-badge--success';
    case 'review_required':
      return 'mark-badge mark-badge--warning';
    default:
      return 'mark-badge mark-badge--danger';
  }
}

export default function DocumentDetailPage() {
  const params = useParams<{ id: string }>();
  const { dictionary: d } = useSettings();
  const doc = getDocumentById(params.id);

  if (!doc) {
    return (
      <div className={`mark-container ${styles.page}`}>
        <Link href="/archive" className={styles.back}>
          <ArrowLeft size={16} aria-hidden="true" />
          {d.document.backToArchive}
        </Link>
        <h1>{d.document.notFoundTitle}</h1>
        <p className="mark-muted">{d.document.notFoundBody}</p>
      </div>
    );
  }

  const metadata: Array<{ label: string; field: ProvenanceField<string | null> }> = [
    { label: d.document.programme, field: { value: programmeLabel(doc.programmeFamily.value, d), provenance: doc.programmeFamily.provenance } },
    { label: d.document.level, field: doc.level },
    { label: d.document.declaredSemester, field: doc.declaredSemester },
    { label: d.document.folderSemester, field: doc.folderSemester },
    { label: d.document.subject, field: doc.subject },
    { label: d.document.assessment, field: doc.assessment },
    { label: d.document.teacher, field: doc.teacher },
    { label: d.document.documentDate, field: doc.documentDate },
  ];

  return (
    <article className={`mark-container ${styles.page}`}>
      <Link href="/archive" className={styles.back}>
        <ArrowLeft size={16} aria-hidden="true" />
        {d.document.backToArchive}
      </Link>

      <div className={styles.titleRow}>
        <h1 className={styles.title}>{doc.fileName}</h1>
        <span className={statusBadgeClass(doc.status)}>{d.archive.status[doc.status]}</span>
        <span className="mark-badge mark-badge--accent">{d.home.sampleBadge}</span>
      </div>

      <div className={styles.facts}>
        <div className={styles.fact}>
          <span className={styles.factLabel}>{d.document.originalFilename}</span>
          <span className={styles.factValue}>{doc.fileName}</span>
        </div>
        <div className={styles.fact}>
          <span className={styles.factLabel}>{d.document.sourceVersion}</span>
          <span className={`mono ${styles.factValue}`}>{doc.versionHash}</span>
        </div>
        <div className={styles.fact}>
          <span className={styles.factLabel}>{d.document.sourceFolder}</span>
          <span className={styles.factValue}>{doc.driveFolderPath}</span>
        </div>
        <div className={styles.fact}>
          <span className={styles.factLabel}>{d.document.pageCount}</span>
          <span className={`tabular ${styles.factValue}`}>{doc.pageCount}</span>
        </div>
        <div className={styles.fact}>
          <span className={styles.factLabel}>{d.document.indexedRows}</span>
          <span className={`tabular ${styles.factValue}`}>{doc.rows.length}</span>
        </div>
        <div className={styles.fact}>
          <span className={styles.factLabel}>{d.document.sourceLink}</span>
          {doc.sourceUrl ? (
            <a href={doc.sourceUrl} target="_blank" rel="noopener noreferrer">
              {d.document.openDrive}
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          ) : (
            <span className={styles.factValue} aria-disabled="true">
              {d.archive.noLiveLink}
            </span>
          )}
        </div>
      </div>

      <p className={styles.note}>{d.document.noLiveLinkNote}</p>

      <section className={styles.section} aria-labelledby="metadata-heading">
        <h2 id="metadata-heading" className={styles.sectionTitle}>
          {d.document.metadataHeading}
        </h2>
        <div className="mark-table-wrap">
          <table className="mark-table">
            <thead>
              <tr>
                <th scope="col">{d.document.metadataHeading}</th>
                <th scope="col">{d.archive.colMetadata}</th>
                <th scope="col">{d.document.colProvenance}</th>
              </tr>
            </thead>
            <tbody>
              {metadata.map(({ label, field }) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td>{field.value ?? d.archive.notStated}</td>
                  <td className={styles.provenanceCell}>
                    <span
                      className={
                        field.provenance === 'unknown'
                          ? 'mark-badge'
                          : 'mark-badge mark-badge--brand'
                      }
                    >
                      {provenanceLabel(field.provenance, d)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="rows-heading">
        <h2 id="rows-heading" className={styles.sectionTitle}>
          {d.document.rowsHeading}
        </h2>
        <p className={styles.sectionIntro}>{d.document.rowsIntro}</p>

        {doc.rows.length > 0 && (
          <>
            <div className={`mark-table-wrap ${styles.desktopTable}`}>
              <table className="mark-table">
                <thead>
                  <tr>
                    <th scope="col">{d.document.colPage}</th>
                    <th scope="col">{d.document.colRow}</th>
                    <th scope="col">{d.document.colRawMark}</th>
                    <th scope="col">{d.document.colKind}</th>
                    <th scope="col">{d.document.colReview}</th>
                  </tr>
                </thead>
                <tbody>
                  {doc.rows.map((row) => (
                    <tr key={`${row.page}-${row.row}`}>
                      <td className="tabular">{row.page}</td>
                      <td className="tabular">{row.row}</td>
                      <td className={styles.rawMark}>
                        {row.gradeRaw === '' ? (
                          <span className={styles.blankValue} aria-label={d.document.kind.blank}>
                            {row.gradeRaw}
                          </span>
                        ) : (
                          row.gradeRaw
                        )}
                      </td>
                      <td>
                        <span className="mark-badge">{d.document.kind[row.gradeKind]}</span>
                      </td>
                      <td>
                        <span
                          className={
                            row.reviewStatus === 'approved'
                              ? 'mark-badge mark-badge--success'
                              : 'mark-badge mark-badge--warning'
                          }
                        >
                          {d.document.review[row.reviewStatus]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className={styles.mobileRows}>
              {doc.rows.map((row) => (
                <li key={`${row.page}-${row.row}`} className={styles.mobileRow}>
                  <dl className={styles.mobileGrid}>
                    <div>
                      <dt>{d.document.colPage} / {d.document.colRow}</dt>
                      <dd className="tabular">{row.page} / {row.row}</dd>
                    </div>
                    <div>
                      <dt>{d.document.colRawMark}</dt>
                      <dd className={styles.rawMark}>
                        {row.gradeRaw === '' ? (
                          <span className={styles.blankValue}>{d.document.kind.blank}</span>
                        ) : (
                          row.gradeRaw
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>{d.document.colKind}</dt>
                      <dd>
                        <span className="mark-badge">{d.document.kind[row.gradeKind]}</span>
                      </dd>
                    </div>
                    <div>
                      <dt>{d.document.colReview}</dt>
                      <dd>
                        <span
                          className={
                            row.reviewStatus === 'approved'
                              ? 'mark-badge mark-badge--success'
                              : 'mark-badge mark-badge--warning'
                          }
                        >
                          {d.document.review[row.reviewStatus]}
                        </span>
                      </dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
          </>
        )}

        <p className={styles.note}>{d.document.hiddenMatricule}</p>
      </section>
    </article>
  );
}
