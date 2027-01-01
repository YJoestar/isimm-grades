'use client';

import { useSettings } from '@/components/SettingsProvider';
import type { ProfileGradesDashboardData } from '@/lib/analytics/profile-grades';
import styles from './profile-grades-dashboard.module.css';

const copy = {
  en: {
    eyebrow: 'MY GRADES',
    heading: 'Grade dashboard',
    intro: 'A personal overview of grade records linked to your selected name. This is not an official transcript and the name link is not verified by ISIMM.',
    unavailable: 'Grade statistics are temporarily unavailable.',
    empty: 'No grade records are linked to this selected name yet.',
    total: 'Linked records',
    numeric: 'Numeric grades',
    average: 'Average',
    median: 'Median',
    highest: 'Highest',
    lowest: 'Lowest',
    pass: 'Pass (>= 10)',
    fail: 'Below 10',
    absence: 'Absences',
    records: 'Records by document',
    document: 'Document',
    grade: 'Grade',
    status: 'Type',
    numericKind: 'Numeric',
    absenceKind: 'Absence',
    pendingKind: 'Pending',
    unavailableKind: 'Unavailable',
    otherKind: 'Other',
    outOf: '/20',
  },
  fr: {
    eyebrow: 'MES NOTES',
    heading: 'Tableau de bord des notes',
    intro: "Aperçu personnel des notes liées au nom sélectionné. Ce n'est pas un relevé officiel et le lien de nom n'est pas vérifié par l'ISIMM.",
    unavailable: 'Les statistiques de notes sont temporairement indisponibles.',
    empty: "Aucune note n'est encore liée à ce nom sélectionné.",
    total: 'Enregistrements liés',
    numeric: 'Notes numériques',
    average: 'Moyenne',
    median: 'Médiane',
    highest: 'Maximum',
    lowest: 'Minimum',
    pass: 'Validé (>= 10)',
    fail: 'En dessous de 10',
    absence: 'Absences',
    records: 'Détails par document',
    document: 'Document',
    grade: 'Note',
    status: 'Type',
    numericKind: 'Numérique',
    absenceKind: 'Absence',
    pendingKind: 'En attente',
    unavailableKind: 'Indisponible',
    otherKind: 'Autre',
    outOf: '/20',
  },
} as const;

function fmt(value: number | null): string {
  if (value === null) return '—';
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);
}

function kindLabel(kind: ProfileGradeRecordKind, t: (typeof copy)['en'] | (typeof copy)['fr']): string {
  switch (kind) {
    case 'numeric': return t.numericKind;
    case 'absence': return t.absenceKind;
    case 'pending': return t.pendingKind;
    case 'unavailable': return t.unavailableKind;
    default: return t.otherKind;
  }
}

type ProfileGradeRecordKind = ProfileGradesDashboardData['records'][number]['kind'];

export function ProfileGradesDashboard({ data }: { data: ProfileGradesDashboardData }) {
  const { locale } = useSettings();
  const t = copy[locale];

  if (data.status !== 'ready') {
    return (
      <section className={styles.panel} aria-labelledby="grades-dashboard-heading">
        <p className={styles.eyebrow}>{t.eyebrow}</p>
        <h2 id="grades-dashboard-heading" className={styles.heading}>{t.heading}</h2>
        <p className={styles.muted}>{t.unavailable}</p>
      </section>
    );
  }

  const stats: Array<{ label: string; value: string; tone?: 'good' | 'warn' | 'neutral' }> = [
    { label: t.total, value: String(data.totalRecords), tone: 'neutral' },
    { label: t.numeric, value: String(data.numericCount), tone: 'neutral' },
    { label: t.average, value: fmt(data.average), tone: data.average !== null && data.average >= 10 ? 'good' : data.average !== null ? 'warn' : 'neutral' },
    { label: t.median, value: fmt(data.median), tone: 'neutral' },
    { label: t.highest, value: fmt(data.highest), tone: 'good' },
    { label: t.lowest, value: fmt(data.lowest), tone: data.lowest !== null && data.lowest < 10 ? 'warn' : 'neutral' },
    { label: t.pass, value: String(data.passCount), tone: 'good' },
    { label: t.fail, value: String(data.failCount), tone: data.failCount > 0 ? 'warn' : 'neutral' },
    { label: t.absence, value: String(data.absenceCount), tone: data.absenceCount > 0 ? 'warn' : 'neutral' },
  ];

  return (
    <section className={styles.panel} aria-labelledby="grades-dashboard-heading">
      <div className={styles.header}>
        <div>
          <p className={styles.eyebrow}>{t.eyebrow}</p>
          <h2 id="grades-dashboard-heading" className={styles.heading}>{t.heading}</h2>
        </div>
        <p className={styles.intro}>{t.intro}</p>
      </div>

      {data.totalRecords === 0 ? (
        <p className={styles.muted}>{t.empty}</p>
      ) : (
        <>
          <div className={styles.stats} aria-label={t.heading}>
            {stats.map((s) => (
              <div key={s.label} className={styles.stat} data-tone={s.tone ?? 'neutral'}>
                <span className={styles.statLabel}>{s.label}</span>
                <strong className={styles.statValue}>
                  {s.value}
                  {(s.label === t.average || s.label === t.median || s.label === t.highest || s.label === t.lowest) && s.value !== '—' ? (
                    <span className={styles.outOf}>{t.outOf}</span>
                  ) : null}
                </strong>
              </div>
            ))}
          </div>

          <div className={styles.recordsBlock}>
            <h3 className={styles.subheading}>{t.records}</h3>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>{t.document}</th>
                    <th>{t.grade}</th>
                    <th>{t.status}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.records.map((r) => (
                    <tr key={r.id}>
                      <td className={styles.docCell}>{r.documentTitle}</td>
                      <td>
                        <span className={styles.gradeValue} data-kind={r.kind}>
                          {r.gradeLabel}
                        </span>
                      </td>
                      <td>
                        <span className={styles.kind} data-kind={r.kind}>{kindLabel(r.kind, t)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
