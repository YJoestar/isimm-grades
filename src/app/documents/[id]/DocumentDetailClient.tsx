'use client';

import Link from 'next/link';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { useSettings } from '@/components/SettingsProvider';
import type { ArchiveDocument, Provenance, ProvenanceField } from '@/data/archive';
import { programmeLabel } from '@/data/archive';
import type { DocumentAnalytics as DocumentAnalyticsData } from '@/lib/analytics/documents';
import { DocumentAnalytics } from './DocumentAnalytics';
import styles from './document.module.css';

function provenanceLabel(provenance: Provenance, d: ReturnType<typeof useSettings>['dictionary']): string {
  switch (provenance) {
    case 'pdf_text': return d.document.provenancePdf;
    case 'folder_path': return d.document.provenanceFolder;
    case 'admin_curated': return d.document.provenanceCurated;
    case 'unknown': return d.document.provenanceUnknown;
  }
}

function statusBadgeClass(status: string): string {
  if (status === 'active') return 'mark-badge mark-badge--success';
  if (status === 'review_required') return 'mark-badge mark-badge--warning';
  return 'mark-badge mark-badge--danger';
}

export function DocumentDetailClient({ doc, analysis }: { doc: ArchiveDocument | null; analysis: DocumentAnalyticsData }) {
  const { dictionary: d } = useSettings();
  if (!doc) {
    return (
      <div className={`mark-container ${styles.page}`}>
        <Link href="/archive" className={styles.back}><ArrowLeft size={16} aria-hidden="true" />{d.document.backToArchive}</Link>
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
  const previewUrl = doc.sourceUrl?.replace(/\/view(?:\?.*)?$/, '/preview');

  return (
    <article className={`mark-container ${styles.page}`}>
      <Link href="/archive" className={styles.back}><ArrowLeft size={16} aria-hidden="true" />{d.document.backToArchive}</Link>
      <div className={styles.titleRow}>
        <h1 className={styles.title}>{doc.fileName}</h1>
        <span className={statusBadgeClass(doc.status)}>{d.archive.status[doc.status]}</span>
        {doc.synthetic && <span className="mark-badge mark-badge--accent">{d.home.sampleBadge}</span>}
      </div>

      {previewUrl && (
        <section className={styles.viewer} aria-label={`PDF preview: ${doc.fileName}`}>
          <iframe src={previewUrl} title={`PDF preview: ${doc.fileName}`} loading="lazy" />
        </section>
      )}

      <div className={styles.facts}>
        <div className={styles.fact}><span className={styles.factLabel}>{d.document.originalFilename}</span><span className={styles.factValue}>{doc.fileName}</span></div>
        <div className={styles.fact}><span className={styles.factLabel}>{d.document.sourceVersion}</span><span className={`mono ${styles.factValue}`}>{doc.versionHash}</span></div>
        <div className={styles.fact}><span className={styles.factLabel}>{d.document.sourceFolder}</span><span className={styles.factValue}>{doc.driveFolderPath}</span></div>
        <div className={styles.fact}><span className={styles.factLabel}>{d.document.pageCount}</span><span className={`tabular ${styles.factValue}`}>{doc.pageCount || d.archive.notStated}</span></div>
        <div className={styles.fact}>
          <span className={styles.factLabel}>{d.document.sourceLink}</span>
          {doc.sourceUrl ? (
            <a href={doc.sourceUrl} target="_blank" rel="noopener noreferrer">{d.document.openDrive}<ExternalLink size={14} aria-hidden="true" /></a>
          ) : <span className={styles.factValue} aria-disabled="true">{d.archive.noLiveLink}</span>}
        </div>
      </div>

      {!doc.sourceUrl && <p className={styles.note}>{d.document.noLiveLinkNote}</p>}
      <DocumentAnalytics data={analysis} />
      <section className={styles.section} aria-labelledby="metadata-heading">
        <h2 id="metadata-heading" className={styles.sectionTitle}>{d.document.metadataHeading}</h2>
        <div className="mark-table-wrap"><table className="mark-table">
          <thead><tr><th scope="col">{d.document.metadataHeading}</th><th scope="col">{d.archive.colMetadata}</th><th scope="col">{d.document.colProvenance}</th></tr></thead>
          <tbody>{metadata.map(({ label, field }) => <tr key={label}>
            <th scope="row">{label}</th><td>{field.value ?? d.archive.notStated}</td>
            <td className={styles.provenanceCell}><span className={field.provenance === 'unknown' ? 'mark-badge' : 'mark-badge mark-badge--brand'}>{provenanceLabel(field.provenance, d)}</span></td>
          </tr>)}</tbody>
        </table></div>
      </section>
      {doc.synthetic && <p className={styles.note}>{d.document.hiddenMatricule}</p>}
    </article>
  );
}
