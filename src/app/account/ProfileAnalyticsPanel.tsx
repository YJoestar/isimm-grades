'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useSettings } from '@/components/SettingsProvider';
import type { ProfileAnalytics } from '@/lib/analytics/profiles';
import styles from './profile-analytics.module.css';

const copy = {
  en: {
    heading: 'Analysis for selected names', warning: 'Name link not verified',
    warningBody: 'These records are linked to names selected on this account. ISIMM has not verified identity, and another account may select the same name. This analysis is not proof that the records belong to you.',
    choose: 'Selected profile', entries: 'Approved numeric marks', average: 'Average mark', median: 'Median', highest: 'Highest', lowest: 'Lowest',
    byPdf: 'By source PDF', bySubject: 'By subject and assessment', source: 'PDF', subject: 'Subject', assessment: 'Assessment', semester: 'Semester', count: 'Entries',
    unavailable: 'Profile analysis is temporarily unavailable.', none: 'No active name claims are linked to this account.', link: 'Choose a name from the archive', signInAction: 'Sign in', noMarks: 'This selected name has no approved numeric marks yet.', signIn: 'Sign in to view analysis for names linked to your account.',
  },
  fr: {
    heading: 'Analyse des noms selectionnes', warning: 'Association non verifiee',
    warningBody: 'Ces documents sont associes aux noms selectionnes sur ce compte. L’identite n’est pas verifiee par l’ISIMM, et un autre compte peut choisir le meme nom. Cette analyse ne prouve pas que ces documents vous appartiennent.',
    choose: 'Profil selectionne', entries: 'Notes numeriques approuvees', average: 'Moyenne', median: 'Mediane', highest: 'Maximum', lowest: 'Minimum',
    byPdf: 'Par PDF source', bySubject: 'Par matiere et evaluation', source: 'PDF', subject: 'Matiere', assessment: 'Evaluation', semester: 'Semestre', count: 'Notes',
    unavailable: 'Analyse du profil temporairement indisponible.', none: 'Aucun nom actif n’est associe a ce compte.', link: 'Choisir un nom dans les archives', signInAction: 'Se connecter', noMarks: 'Aucune note numerique approuvee pour ce nom.', signIn: 'Connectez-vous pour voir les analyses des noms associes a votre compte.',
  },
};
const fmt = (value: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value);

export function ProfileAnalyticsPanel({ data, signedIn, nameClaimEnabled }: { data: ProfileAnalytics; signedIn: boolean; nameClaimEnabled: boolean }) {
  const { locale } = useSettings();
  const t = copy[locale];
  const [candidateId, setCandidateId] = useState(data.profiles[0]?.candidateId ?? '');
  const profile = useMemo(() => data.profiles.find((item) => item.candidateId === candidateId) ?? data.profiles[0], [candidateId, data.profiles]);
  return (
    <section className={styles.panel} aria-labelledby="profile-analysis-heading">
      <div className={styles.header}><p className={styles.eyebrow}>M-ARK / PROFILE</p><h2 id="profile-analysis-heading">{t.heading}</h2></div>
      {signedIn && data.status === 'ready' && data.profiles.length > 0 && <div className={styles.warning} role="note"><strong>{t.warning}</strong><p>{t.warningBody}</p></div>}
      {!signedIn ? <div className={styles.empty}><p>{t.signIn}</p><Link href="/sign-in" className="mark-button mark-button--secondary">{t.signInAction}</Link></div> : data.status !== 'ready' ? <p className={styles.empty}>{t.unavailable}</p> : data.profiles.length === 0 ? <div className={styles.empty}><p>{t.none}</p>{nameClaimEnabled && <Link href="/name-select" className="mark-button mark-button--secondary">{t.link}</Link>}</div> : <>
        <div className={styles.selector}><label htmlFor="profile-analysis-select">{t.choose}</label><select id="profile-analysis-select" value={profile?.candidateId} onChange={(event) => setCandidateId(event.target.value)}>
          {data.profiles.map((item) => <option value={item.candidateId} key={item.candidateId}>{item.displayName} / {item.classLabel}</option>)}
        </select></div>
        {profile && <>
          <h3 className={styles.profileTitle}>{profile.displayName}<span>{profile.classLabel}</span></h3>
          {!profile.summary ? <p className={styles.empty}>{t.noMarks}</p> : <>
            <div className={styles.stats}>{[[t.entries, fmt(profile.count)], [t.average, fmt(profile.summary.average)], [t.median, fmt(profile.summary.median)], [t.highest, fmt(profile.summary.highest)], [t.lowest, fmt(profile.summary.lowest)]].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
            <div className={styles.tables}>
              <section><h3>{t.byPdf}</h3><div className={styles.scroll}><table><thead><tr><th>{t.source}</th><th>{t.count}</th><th>{t.average}</th><th>{t.median}</th></tr></thead><tbody>{profile.documents.map((item) => <tr key={item.document}><td>{item.document}</td><td>{item.count}</td><td>{fmt(item.average)}</td><td>{fmt(item.median)}</td></tr>)}</tbody></table></div></section>
              <section><h3>{t.bySubject}</h3><div className={styles.scroll}><table><thead><tr><th>{t.subject}</th><th>{t.assessment}</th><th>{t.semester}</th><th>{t.count}</th><th>{t.average}</th></tr></thead><tbody>{profile.subjects.map((item) => <tr key={`${item.normalizedSubject}|${item.assessment}|${item.semester}`}><td>{item.subject}</td><td>{item.assessment}</td><td>{item.semester}</td><td>{item.count}</td><td>{fmt(item.average)}</td></tr>)}</tbody></table></div></section>
            </div>
          </>}
        </>}
      </>}
    </section>
  );
}
