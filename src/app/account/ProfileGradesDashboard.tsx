'use client';

import { useState } from 'react';
import { useSettings } from '@/components/SettingsProvider';
import type { ProfileGradesDashboardData } from '@/lib/analytics/profile-grades';
import styles from './profile-grades-dashboard.module.css';

const copy = {
  en: {
    eyebrow: 'MY RECORDS',
    heading: 'Record overview',
    intro: 'A personal overview of published records linked to your selected name. This is not an official transcript and the name link is not verified by ISIMM.',
    unavailable: 'Record statistics are temporarily unavailable.',
    empty: 'No records are linked to this selected name yet.',
    total: 'Published records',
    numeric: 'Numeric marks',
    absence: 'Absences',
    blank: 'Blank cells',
    dash: 'Dash values',
    other: 'Other notations',
    subjects: 'Subjects represented',
    timeline: 'Numeric marks over time',
    noTimeline: 'No numeric marks to plot yet.',
    noTrend: 'A trend needs at least three comparable dated marks; none is available here.',
    insightHeading: 'What stands out',
    latest: 'Latest dated mark',
    coverage: 'Coverage',
    metadataGap: 'Missing PDF date',
    noInsights: 'No observations to summarize yet.',
    mark: 'Mark',
    subject: 'Subject',
    all: 'All assessments',
    document: 'Document',
    assessment: 'Assessment',
    date: 'Date',
    grade: 'Grade',
    type: 'Type',
    numericKind: 'Numeric',
    absenceKind: 'Absence',
    blankKind: 'Blank',
    dashKind: 'Dash',
    pendingKind: 'Pending',
    unavailableKind: 'Unavailable',
    otherKind: 'Other',
  },
  fr: {
    eyebrow: 'MES RELEVÉS',
    heading: 'Aperçu des relevés',
    intro: "Aperçu personnel des relevés publiés liés au nom sélectionné. Ce n'est pas un relevé officiel et le lien de nom n'est pas vérifié par l'ISIMM.",
    unavailable: 'Les statistiques de relevés sont temporairement indisponibles.',
    empty: "Aucun relevé n'est encore lié à ce nom sélectionné.",
    total: 'Relevés publiés',
    numeric: 'Notes numériques',
    absence: 'Absences',
    blank: 'Cellules vides',
    dash: 'Valeurs tiret',
    other: 'Autres notations',
    subjects: 'Matières représentées',
    timeline: 'Notes numériques dans le temps',
    noTimeline: "Aucune note numérique à tracer pour l'instant.",
    noTrend: "Une évolution nécessite au moins trois notes numériques comparables datées ; aucune n'est disponible ici.",
    insightHeading: 'À retenir',
    latest: 'Note datée la plus récente',
    coverage: 'Couverture',
    metadataGap: 'Date PDF manquante',
    noInsights: "Aucune observation à résumer pour l'instant.",
    mark: 'Note',
    subject: 'Matière',
    all: 'Toutes les évaluations',
    document: 'Document',
    assessment: 'Évaluation',
    date: 'Date',
    grade: 'Note',
    type: 'Type',
    numericKind: 'Numérique',
    absenceKind: 'Absence',
    blankKind: 'Vide',
    dashKind: 'Tiret',
    pendingKind: 'En attente',
    unavailableKind: 'Indisponible',
    otherKind: 'Autre',
  },
} as const;

function fmt(value: number | null): string {
  if (value === null) return '—';
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);
}

function kindLabel(kind: ProfileGradesDashboardData['records'][number]['kind'], t: Copy): string {
  switch (kind) {
    case 'numeric': return t.numericKind;
    case 'absence': return t.absenceKind;
    case 'blank': return t.blankKind;
    case 'dash': return t.dashKind;
    case 'pending': return t.pendingKind;
    case 'unavailable': return t.unavailableKind;
    default: return t.otherKind;
  }
}

type Copy = (typeof copy)['en'] | (typeof copy)['fr'];

export function ProfileGradesDashboard({ data }: { data: ProfileGradesDashboardData }) {
  const { locale } = useSettings();
  const t = copy[locale];
  const [assessmentFilter, setAssessmentFilter] = useState('all');

  const assessments = [...new Set(data.records.map((r) => r.assessment).filter((a) => a && a !== '—'))].sort((a, b) => a.localeCompare(b));
  const filtered = assessmentFilter === 'all' ? data.records : data.records.filter((r) => r.assessment === assessmentFilter);
  const numericFiltered = filtered.filter((r) => r.kind === 'numeric');
  const dated = numericFiltered.filter((r) => r.dateValue).sort((a, b) => (a.dateValue ?? '').localeCompare(b.dateValue ?? ''));
  const insights: Array<{ title: string; body: string }> = [];
  if (dated.length > 0) {
    const latest = dated[dated.length - 1];
    insights.push({
      title: t.latest,
      body: `${latest.subject} — ${latest.assessment}: ${latest.gradeLabel} (${latest.dateValue}).`,
    });
  }
  const undated = numericFiltered.length - dated.length;
  if (undated > 0) {
    insights.push({
      title: t.metadataGap,
      body: `${undated} numeric record${undated === 1 ? '' : 's'} have no PDF date and are not plotted.`,
    });
  }
  if (filtered.length > 0) {
    const subjectCounts = new Map<string, number>();
    for (const r of filtered) subjectCounts.set(r.subject, (subjectCounts.get(r.subject) ?? 0) + 1);
    const [topSubject, topCount] = [...subjectCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (topSubject) {
      insights.push({
        title: t.coverage,
        body: `${topSubject} has ${topCount} indexed record${topCount === 1 ? '' : 's'} in the archive.`,
      });
    }
  }

  if (data.status !== 'ready') {
    return (
      <section className={styles.panel} aria-labelledby="records-overview-heading">
        <p className={styles.eyebrow}>{t.eyebrow}</p>
        <h2 id="records-overview-heading" className={styles.heading}>{t.heading}</h2>
        <p className={styles.muted}>{t.unavailable}</p>
      </section>
    );
  }

  const stats: Array<{ label: string; value: string; sub?: string }> = [
    { label: t.total, value: String(data.totalRecords) },
    { label: t.numeric, value: String(data.numericCount) },
    { label: t.absence, value: String(data.absenceCount) },
    { label: t.blank, value: String(data.blankCount) },
    { label: t.dash, value: String(data.dashCount) },
    { label: t.other, value: String(data.otherCount) },
    { label: t.subjects, value: String(data.subjects.length) },
  ];

  return (
    <section className={styles.panel} aria-labelledby="records-overview-heading">
      <div className={styles.header}>
        <div>
          <p className={styles.eyebrow}>{t.eyebrow}</p>
          <h2 id="records-overview-heading" className={styles.heading}>{t.heading}</h2>
        </div>
        <p className={styles.intro}>{t.intro}</p>
      </div>

      {data.totalRecords === 0 ? (
        <p className={styles.muted}>{t.empty}</p>
      ) : (
        <>
          <div className={styles.stats} aria-label={t.heading}>
            {stats.map((s) => (
              <div key={s.label} className={styles.stat}>
                <span className={styles.statLabel}>{s.label}</span>
                <strong className={styles.statValue}>{s.value}</strong>
              </div>
            ))}
          </div>

          <div className={styles.timelineSection}>
            <div className={styles.timelineHeader}>
              <h3 className={styles.subheading}>{t.timeline}</h3>
              {assessments.length > 0 && (
                <label className={styles.filterLabel}>
                  {t.assessment}:
                  <select
                    className={styles.filterSelect}
                    value={assessmentFilter}
                    onChange={(e) => setAssessmentFilter(e.target.value)}
                  >
                    <option value="all">{t.all}</option>
                    {assessments.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            {filtered.filter((r) => r.kind === 'numeric').length === 0 ? (
              <p className={styles.muted}>{t.noTimeline}</p>
            ) : (
              <Timeline records={filtered} t={t} />
            )}
          </div>

          <div className={styles.insightsSection}>
            <h3 className={styles.subheading}>{t.insightHeading}</h3>
            {insights.length === 0 ? (
              <p className={styles.muted}>{t.noInsights}</p>
            ) : (
              <ul className={styles.insightsList}>
                {insights.map((item) => (
                  <li key={item.title} className={styles.insight}>
                    <strong>{item.title}</strong>
                    <span>{item.body}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className={styles.recordsBlock}>
            <h3 className={styles.subheading}>{t.document}</h3>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>{t.subject}</th>
                    <th>{t.assessment}</th>
                    <th>{t.date}</th>
                    <th>{t.grade}</th>
                    <th>{t.type}</th>
                    <th>{t.document}</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.id}>
                      <td>{r.subject}</td>
                      <td>{r.assessment}</td>
                      <td>{r.dateRaw ?? '—'}</td>
                      <td>
                        <span className={styles.gradeValue} data-kind={r.kind}>{r.gradeLabel}</span>
                      </td>
                      <td><span className={styles.kind} data-kind={r.kind}>{kindLabel(r.kind, t)}</span></td>
                      <td className={styles.docCell}>{r.documentTitle}</td>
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

function Timeline({ records, t }: { records: ProfileGradesDashboardData['records']; t: Copy }) {
  const numeric = records.filter((r) => r.kind === 'numeric').sort((a, b) => (a.dateValue ?? '').localeCompare(b.dateValue ?? ''));
  if (numeric.length < 1) return null;
  const single = numeric.length === 1;

  const width = 600;
  const height = 220;
  const padX = 36;
  const padTop = 28;
  const padBottom = 40;
  const min = Math.min(...numeric.map((r) => r.gradeValue as number));
  const max = Math.max(...numeric.map((r) => r.gradeValue as number));
  const span = Math.max(1, max - min);
  const stepX = single ? (width - padX * 2) / 2 : numeric.length > 1 ? (width - padX * 2) / (numeric.length - 1) : 0;
  const xFor = (i: number) => (single ? (width - padX * 2) / 2 : padX + i * stepX);
  const yFor = (v: number) => padTop + (1 - (v - min) / span) * (height - padTop - padBottom);

  return (
    <div className={styles.timelineWrap}>
      <svg
        className={styles.timelineSvg}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${t.timeline}: ${numeric.length} numeric marks`}
      >
        <line x1={padX} y1={padTop} x2={padX} y2={height - padBottom} className={styles.axis} />
        <line x1={padX} y1={height - padBottom} x2={width - padX} y2={height - padBottom} className={styles.axis} />
        <text x={padX} y={padTop - 8} className={styles.axisText}>{fmt(max)}</text>
        <text x={padX} y={height - padBottom + 16} className={styles.axisText}>{fmt(min)}</text>
        {!single && (
          <polyline
            points={numeric.map((r, i) => `${xFor(i)},${yFor(r.gradeValue as number)}`).join(' ')}
            className={styles.line}
          />
        )}
        {numeric.map((r, i) => (
          <circle
            key={r.id}
            cx={xFor(i)}
            cy={yFor(r.gradeValue as number)}
            r={single ? 6 : 4}
            className={styles.point}
          >
            <title>{`${r.subject} — ${r.gradeLabel} — ${r.dateValue}`}</title>
          </circle>
        ))}
      </svg>
    </div>
  );
}
