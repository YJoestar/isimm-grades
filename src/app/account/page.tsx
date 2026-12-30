'use client';

import Link from 'next/link';
import { useSettings } from '@/components/SettingsProvider';
import styles from './account.module.css';

export default function AccountPage() {
  const { dictionary: d } = useSettings();

  return (
    <div className={`mark-container ${styles.page}`}>
      <div>
        <h1 className={styles.asideTitle}>{d.account.title}</h1>
        <p className={styles.asideIntro}>{d.account.intro}</p>
        <Link href="/sign-in" className="mark-button mark-button--secondary">
          {d.nav.signIn}
        </Link>
      </div>

      <div>
        <section className={styles.section} aria-labelledby="unverified-notice">
          <div className="mark-notice mark-notice--accent" role="note">
            <h2 id="unverified-notice" className={styles.sectionTitle}>
              {d.account.featureDisabledTitle}
            </h2>
            <p>{d.account.featureDisabledBody}</p>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="radar-title">
          <h2 id="radar-title" className={styles.sectionTitle}>
            {d.account.radarTitle}
          </h2>
          <p className={styles.sectionBody}>{d.account.radarDisabledBody}</p>
          <p className="mark-hint">{d.account.unverifiedNotice}</p>
        </section>
      </div>
    </div>
  );
}
