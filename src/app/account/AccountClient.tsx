'use client';

import Link from 'next/link';
import { useSettings } from '@/components/SettingsProvider';
import { signOutAction } from '@/app/auth/actions';
import { ProfileAnalyticsPanel } from './ProfileAnalyticsPanel';
import type { ProfileAnalytics } from '@/lib/analytics/profiles';
import styles from './account.module.css';

export function AccountClient({
  signedIn,
  nameClaimEnabled,
  profileAnalytics,
}: {
  signedIn: boolean;
  nameClaimEnabled: boolean;
  profileAnalytics: ProfileAnalytics;
}) {
  const { dictionary: d } = useSettings();

  return (
    <div className={`mark-container ${styles.page}`}>
      <div>
        <h1 className={styles.asideTitle}>{d.account.title}</h1>
        <p className={styles.asideIntro}>{d.account.intro}</p>
        {signedIn ? (
          <div className="mark-stack">
            <span className="mark-badge mark-badge--brand">{d.account.signedInBadge}</span>
            <form action={signOutAction}>
              <button type="submit" className="mark-button mark-button--secondary">
                {d.account.signOut}
              </button>
            </form>
          </div>
        ) : (
          <Link href="/sign-in" className="mark-button mark-button--secondary">
            {d.nav.signIn}
          </Link>
        )}
      </div>

      <div>
        <ProfileAnalyticsPanel data={profileAnalytics} signedIn={signedIn} nameClaimEnabled={nameClaimEnabled} />
        {!nameClaimEnabled && <section className={styles.section} aria-labelledby="unverified-notice">
          <div className="mark-notice mark-notice--accent" role="note">
            <h2 id="unverified-notice" className={styles.sectionTitle}>{d.account.featureDisabledTitle}</h2>
            <p>{d.account.featureDisabledBody}</p>
          </div>
        </section>}
      </div>
    </div>
  );
}
