'use client';

import { useSettings } from './SettingsProvider';
import styles from './SiteFooter.module.css';

export function SiteFooter() {
  const { dictionary: d } = useSettings();

  return (
    <footer className={styles.footer} aria-label={d.nav.footer}>
      <div className={`mark-container ${styles.inner}`}>
        <p className={styles.note}>{d.brand.independenceFooter}</p>
        <p className={styles.provisional}>{d.brand.provisional}</p>
      </div>
    </footer>
  );
}
