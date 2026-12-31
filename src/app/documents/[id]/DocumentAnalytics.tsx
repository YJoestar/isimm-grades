'use client';

import type { DocumentAnalytics as DocumentAnalysisData } from '@/lib/analytics/documents';
import { useSettings } from '@/components/SettingsProvider';
import styles from './document-analysis.module.css';

const copy = {
  en: {
    heading: 'Analysis of this PDF', entries: 'Approved numeric marks', average: 'Average', median: 'Median',
    range: 'Lowest to highest', quartiles: 'Q1 to Q3', belowTen: 'Entries under 10', distribution: 'Mark distribution',
    classes: 'Breakdown by class', class: 'Class', count: 'Entries', bestAverage: 'Mean', classMedian: 'Median',
    noMarks: 'No approved numeric marks are indexed for this PDF yet.', notIndexed: 'This PDF has no extracted version in the archive yet. Analysis will appear after its rows are indexed.', unavailable: 'PDF analysis is temporarily unavailable.',
    note: 'These are source mark entries for this document. Values under 10 are not labelled as fails; a single PDF may not represent a final course result. Numeric source values, including negatives, are preserved.',
  },
  fr: {
    heading: 'Analyse de ce PDF', entries: 'Notes numeriques approuvees', average: 'Moyenne', median: 'Mediane',
    range: 'Minimum a maximum', quartiles: 'Q1 a Q3', belowTen: 'Notes sous 10', distribution: 'Repartition des notes',
    classes: 'Repartition par classe', class: 'Classe', count: 'Notes', bestAverage: 'Moyenne', classMedian: 'Mediane',
    noMarks: 'Aucune note numerique approuvee n’est indexee pour ce PDF.', notIndexed: 'Ce PDF n’a pas encore de version extraite dans l’archive. L’analyse apparaitra apres l’indexation de ses lignes.', unavailable: 'Analyse du PDF temporairement indisponible.',
    note: 'Ces chiffres concernent les notes de ce document. Une note sous 10 n’est pas qualifiee d’echec; un PDF seul ne represente pas necessairement le resultat final du cours. Les valeurs numeriques source, y compris negatives, sont conservees.',
  },
};
const fmt = (value: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);

export function DocumentAnalytics({ data }: { data: DocumentAnalysisData }) {
  const { locale } = useSettings();
  const t = copy[locale];
  return (
    <section className={styles.panel} aria-labelledby="document-analysis-heading">
      <header className={styles.header}><h2 id="document-analysis-heading">{t.heading}</h2></header>
      {data.status === 'unavailable' || data.status === 'not_found' ? <p className={styles.message}>{t.unavailable}</p> : data.status === 'not_indexed' ? <p className={styles.message}>{t.notIndexed}</p> : !data.summary ? <p className={styles.message}>{t.noMarks}</p> : <>
        <div className={styles.stats}>
          {[[t.entries, fmt(data.summary.count)], [t.average, fmt(data.summary.average)], [t.median, fmt(data.summary.median)], [t.quartiles, `${fmt(data.summary.q1)}-${fmt(data.summary.q3)}`], [t.range, `${fmt(data.summary.lowest)}-${fmt(data.summary.highest)}`], [t.belowTen, `${fmt(data.belowTen)} (${fmt(data.belowTen / data.summary.count * 100)}%)`]].map(([label, value]) => <div className={styles.stat} key={label}><span>{label}</span><strong>{value}</strong></div>)}
        </div>
        <div className={styles.distribution}><h3>{t.distribution}</h3><div className={styles.bands}>
          {data.bands.map((band) => <div className={styles.band} key={band.label}><span>{band.label}</span><div className={styles.track}><i style={{ width: `${Math.max(0, band.count / data.summary!.count * 100)}%` }} /></div><b>{band.count}</b></div>)}
        </div></div>
        {data.classes.length > 0 && <div className={styles.classBlock}><h3>{t.classes}</h3><div className={styles.tableWrap}><table><thead><tr><th>{t.class}</th><th>{t.count}</th><th>{t.bestAverage}</th><th>{t.classMedian}</th><th>{t.range}</th></tr></thead><tbody>
          {data.classes.map((item) => <tr key={item.label}><th scope="row">{item.label}</th><td>{item.count}</td><td>{fmt(item.average)}</td><td>{fmt(item.median)}</td><td>{fmt(item.lowest)}-{fmt(item.highest)}</td></tr>)}
        </tbody></table></div></div>}
        <p className={styles.note}>{t.note}</p>
      </>}
    </section>
  );
}
