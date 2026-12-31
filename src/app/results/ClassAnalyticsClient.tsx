'use client';

import { useMemo, useState } from 'react';
import { useSettings } from '@/components/SettingsProvider';
import type { ClassAnalytics } from '@/lib/analytics/classes';
import styles from './class-analytics.module.css';

const copy = {
  en: {
    eyebrow: 'LIVE ARCHIVE ANALYSIS', title: 'Class performance',
    intro: 'A class-level view of published numeric marks, grouped by academic cohort and specialty.',
    entries: 'Numeric mark entries', average: 'Average', median: 'Median', highest: 'Highest', lowest: 'Lowest',
    distribution: 'Mark distribution', compare: 'Class averages', selected: 'Selected class',
    middleHalf: 'Q1-Q3', deviation: 'Std. deviation', subjectHeading: 'By subject and assessment',
    subjectIntro: 'Assessment types stay separate. Rows are ranked by average; entry counts give the context.',
    subject: 'Subject', assessment: 'Assessment', semester: 'PDF semester', mean: 'Average', qRange: 'Q1-Q3', range: 'Range',
    entryCount: '{count} published numeric entries',
    caveat: 'Each published numeric mark is counted once. Students can appear across subjects and assessments. Class averages mix the available subject and assessment entries without weighting, so class-to-class comparisons are descriptive, not like-for-like student averages or GPA. Source values, including negatives, are preserved.',
    unavailable: 'Live class data is temporarily unavailable.', empty: 'No approved numeric marks are available yet.',
  },
  fr: {
    eyebrow: 'ANALYSE DES DONNÉES EN DIRECT', title: 'Résultats par classe',
    intro: 'Vue par classe des notes numériques publiées, regroupées par niveau et spécialité.',
    entries: 'Notes numériques', average: 'Moyenne', median: 'Médiane', highest: 'Maximum', lowest: 'Minimum',
    distribution: 'Répartition des notes', compare: 'Moyennes des classes', selected: 'Classe sélectionnée',
    middleHalf: 'Q1-Q3', deviation: 'Écart-type', subjectHeading: 'Par matière et évaluation',
    subjectIntro: 'Les types d’évaluation restent séparés. Les lignes sont classées par moyenne; le nombre de notes est indiqué.',
    subject: 'Matière', assessment: 'Évaluation', semester: 'Semestre du PDF', mean: 'Moyenne', qRange: 'Q1-Q3', range: 'Étendue',
    entryCount: '{count} notes numériques publiées',
    caveat: 'Chaque note numérique publiée est comptée une fois. Les étudiants peuvent apparaître dans plusieurs matières et évaluations. Les moyennes de classe regroupent les notes disponibles sans pondération; les comparaisons entre classes sont descriptives, pas comparables à une moyenne finale d’étudiant. Les valeurs source, y compris négatives, sont conservées.',
    unavailable: 'Les données des classes sont temporairement indisponibles.', empty: 'Aucune note numérique approuvée pour le moment.',
  },
};

function fmt(value: number) {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);
}

export function ClassAnalyticsClient({ data }: { data: ClassAnalytics }) {
  const { locale } = useSettings();
  const t = copy[locale];
  const [selectedLabel, setSelectedLabel] = useState(data.classes[0]?.label ?? '');
  const selected = useMemo(() => data.classes.find((item) => item.label === selectedLabel) ?? data.classes[0], [data.classes, selectedLabel]);
  const maxBand = Math.max(1, ...(selected?.bands.map((band) => band.count) ?? []));
  const maxAverage = Math.max(20, ...data.classes.map((item) => item.average));

  return (
    <main className={`mark-container ${styles.page}`}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>{t.eyebrow}</p>
        <h1>{t.title}</h1>
        <p>{t.intro}</p>
      </header>
      {data.status !== 'ready' ? <p className={styles.message}>{t.unavailable}</p> : data.classes.length === 0 ? <p className={styles.message}>{t.empty}</p> : <>
        <div className={styles.toolbar}>
          <label htmlFor="class-select">{t.selected}</label>
          <select id="class-select" value={selected?.label} onChange={(event) => setSelectedLabel(event.target.value)}>
            {data.classes.map((item) => <option key={item.label} value={item.label}>{item.label}</option>)}
          </select>
        </div>
        {selected && <>
          <section className={styles.stats} aria-label={selected.label}>
            {[ [t.entries, fmt(selected.count)], [t.average, fmt(selected.average)], [t.median, fmt(selected.median)], [t.middleHalf, `${fmt(selected.q1)}-${fmt(selected.q3)}`], [t.deviation, fmt(selected.standardDeviation)], [t.highest, fmt(selected.highest)], [t.lowest, fmt(selected.lowest)] ].map(([label, value]) => <div className={styles.stat} key={label}><span>{label}</span><strong>{value}</strong></div>)}
          </section>
          <section className={styles.charts}>
            <article className={styles.chartPanel}>
              <h2>{t.distribution}</h2>
              <p className={styles.chartSubtitle}>{t.entryCount.replace('{count}', fmt(selected.count))}</p>
              <div className={styles.histogram} role="img" aria-label={`${t.distribution} for ${selected.label}`}>
                {selected.bands.map((band) => <div className={styles.band} key={band.label} title={`${band.label}: ${band.count}`}><span className={styles.barArea}><i style={{ height: `${Math.max(2, (band.count / maxBand) * 100)}%` }} /></span><b>{band.count}</b><small>{band.label}</small></div>)}
              </div>
            </article>
            <article className={styles.chartPanel}>
              <h2>{t.compare}</h2>
              <div className={styles.comparison}>
                {data.classes.map((item) => <div className={`${styles.compareRow} ${item.label === selected.label ? styles.active : ''}`} key={item.label}>
                  <span>{item.label}</span><div className={styles.track}><i style={{ width: `${Math.max(0, Math.min(100, item.average / maxAverage * 100))}%` }} /></div><b>{fmt(item.average)}</b><small>{item.count}</small>
                </div>)}
              </div>
            </article>
          </section>
          <section className={styles.subjectPanel}>
            <div className={styles.subjectHeader}><h2>{t.subjectHeading}</h2><p>{t.subjectIntro}</p></div>
            <div className={styles.subjectTableWrap}>
              <table className={styles.subjectTable}>
                <thead><tr><th>{t.subject}</th><th>{t.assessment}</th><th>{t.semester}</th><th>{t.entries}</th><th>{t.mean}</th><th>{t.median}</th><th>{t.qRange}</th><th>{t.range}</th></tr></thead>
                <tbody>{selected.subjects.map((item) => <tr key={`${item.normalizedSubject}|${item.assessment}|${item.semester}`}>
                  <td>{item.subject}</td><td>{item.assessment}</td><td>{item.semester}</td><td>{item.count}</td><td>{fmt(item.average)}</td><td>{fmt(item.median)}</td><td>{fmt(item.q1)}-{fmt(item.q3)}</td><td>{fmt(item.lowest)}-{fmt(item.highest)}</td>
                </tr>)}</tbody>
              </table>
            </div>
          </section>
          <p className={styles.caveat}>{t.caveat}</p>
        </>}
      </>}
    </main>
  );
}
