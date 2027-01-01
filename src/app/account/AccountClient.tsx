'use client';

import Link from 'next/link';
import { useSettings } from '@/components/SettingsProvider';
import { signOutAction } from '@/app/auth/actions';
import { programmeFamilies, programmeLabel } from '@/data/archive';
import type { SelectedCandidateContext } from '@/lib/auth/name-login';
import type { ProfileGradesDashboardData } from '@/lib/analytics/profile-grades';
import { ProfileGradesDashboard } from './ProfileGradesDashboard';
import styles from './account.module.css';

function programmeValue(
  familyId: string | null,
  d: ReturnType<typeof useSettings>['dictionary'],
  notStated: string,
): string {
  if (familyId && (programmeFamilies as readonly string[]).includes(familyId)) {
    return programmeLabel(familyId as (typeof programmeFamilies)[number], d);
  }
  return familyId ?? notStated;
}

export function AccountClient({
  signedIn,
  selection,
  selectionLoadFailed,
  isAdmin,
  gradesDashboard,
}: {
  signedIn: boolean;
  selection: SelectedCandidateContext | null;
  selectionLoadFailed: boolean;
  isAdmin: boolean;
  gradesDashboard: ProfileGradesDashboardData | null;
}) {
  const { dictionary: d } = useSettings();

  return (
    <div className={`mark-container ${styles.page}`}>
      <aside>
        <h1 className={styles.asideTitle}>{d.account.title}</h1>
        <p className={styles.asideIntro}>{d.account.intro}</p>
        {signedIn ? (
          <div className="mark-stack">
            <div>
              <span className="mark-badge mark-badge--brand">{d.account.signedInBadge}</span>
            </div>
            <form action={signOutAction}>
              <button type="submit" className="mark-button mark-button--secondary">
                {d.account.signOut}
              </button>
            </form>
            {isAdmin && (
              <Link href="/admin/import" className="mark-button mark-button--quiet">
                {d.account.adminAccess}
              </Link>
            )}
          </div>
        ) : (
          <Link href="/sign-in" className="mark-button mark-button--secondary">
            {d.nav.signIn}
          </Link>
        )}
      </aside>

      <div>
        {signedIn ? (
          <>
            {selectionLoadFailed ? (
              <section className={styles.section} aria-labelledby="claim-load-error-heading">
                <h2 id="claim-load-error-heading" className={styles.sectionTitle}>
                  {d.account.claimLoadErrorTitle}
                </h2>
                <div className="mark-notice mark-notice--warning" role="alert">
                  <p>{d.account.claimLoadErrorBody}</p>
                </div>
              </section>
            ) : selection ? (
              <section className={styles.section} aria-labelledby="selected-name-heading">
                <h2 id="selected-name-heading" className={styles.sectionTitle}>
                  {d.account.selectedNameHeading}
                </h2>
                <div className={`mark-notice mark-notice--accent ${styles.selectionCard}`}>
                  <p className={styles.selectedName}>{selection.displayName}</p>
                  <div>
                    <span className="mark-badge mark-badge--warning">
                      {d.account.claimUnverified}
                    </span>
                  </div>
                  <dl className={styles.contextList}>
                    <div>
                      <dt>{d.account.programmeLabel}</dt>
                      <dd>{programmeValue(selection.programmeFamilyId, d, d.account.notStated)}</dd>
                    </div>
                    <div>
                      <dt>{d.account.levelLabel}</dt>
                      <dd>{selection.levelLabel ?? d.account.notStated}</dd>
                    </div>
                    <div>
                      <dt>{d.account.cohortLabel}</dt>
                      <dd>{selection.cohortContext ?? d.account.notStated}</dd>
                    </div>
                    <div>
                      <dt>{d.account.groupLabel}</dt>
                      <dd>{selection.groupContext ?? d.account.notStated}</dd>
                    </div>
                  </dl>
                </div>
                <p className={styles.sectionBody}>{d.account.unverifiedNotice}</p>
                <Link href="/name-select" className="mark-button mark-button--secondary">
                  {d.account.changeNameAction}
                </Link>

                {gradesDashboard ? <ProfileGradesDashboard data={gradesDashboard} /> : null}
              </section>
            ) : (
              <section className={styles.section} aria-labelledby="no-selection-heading">
                <h2 id="no-selection-heading" className={styles.sectionTitle}>
                  {d.account.noSelectionTitle}
                </h2>
                <p className={styles.sectionBody}>{d.account.noSelectionBody}</p>
                <Link href="/name-select" className="mark-button mark-button--primary">
                  {d.account.selectNameAction}
                </Link>
              </section>
            )}

            <section className={styles.section} aria-labelledby="temporary-session-heading">
              <h2 id="temporary-session-heading" className={styles.sectionTitle}>
                {d.account.temporarySessionTitle}
              </h2>
              <p className={styles.sectionBody}>{d.account.temporarySessionBody}</p>
            </section>

            <section className={styles.section} aria-labelledby="privacy-boundary-heading">
              <h2 id="privacy-boundary-heading" className={styles.sectionTitle}>
                {d.account.privacyBoundaryTitle}
              </h2>
              <p className={styles.sectionBody}>{d.account.privacyBoundaryBody}</p>
            </section>
          </>
        ) : (
          <>
            <section className={styles.section} aria-labelledby="sign-in-prompt-heading">
              <h2 id="sign-in-prompt-heading" className={styles.sectionTitle}>
                {d.account.signInPromptTitle}
              </h2>
              <p className={styles.sectionBody}>{d.account.signInPromptBody}</p>
              <Link href="/sign-in" className="mark-button mark-button--primary">
                {d.nav.signIn}
              </Link>
            </section>
            <section className={styles.section} aria-labelledby="privacy-boundary-logged-out">
              <h2 id="privacy-boundary-logged-out" className={styles.sectionTitle}>
                {d.account.privacyBoundaryTitle}
              </h2>
              <p className={styles.sectionBody}>{d.account.privacyBoundaryBody}</p>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
