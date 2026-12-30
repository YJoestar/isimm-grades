'use client';

import Link from 'next/link';
import { Moon, Sun } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { useSettings } from './SettingsProvider';
import styles from './SiteHeader.module.css';

export function SiteHeader({ signedIn = false }: { signedIn?: boolean }) {
  const { dictionary: d, locale, setLocale, theme, toggleTheme } = useSettings();

  return (
    <header className={styles.header}>
      <div className={`mark-container ${styles.inner}`}>
        <Link href="/" className={styles.brand} aria-label={d.brand.homeLink}>
          <BrandMark size={28} title={d.brand.markLabel} />
          <span className={styles.wordmark}>
            <span className={styles.name}>{d.brand.name}</span>
            <span className={styles.descriptor}>{d.brand.descriptor}</span>
          </span>
        </Link>

        <div className={styles.right}>
          <nav className={styles.nav} aria-label={d.nav.main}>
            <Link href="/archive" className={styles.navLink}>
              {d.nav.archive}
            </Link>
            <Link href={signedIn ? '/account' : '/sign-in'} className={styles.navLink}>
              {signedIn ? d.nav.account : d.nav.signIn}
            </Link>
          </nav>

          <div className={styles.controls}>
            <div className={styles.langGroup} role="group" aria-label={d.nav.language}>
              <button
                type="button"
                className={styles.langButton}
                aria-pressed={locale === 'en'}
                lang="en"
                onClick={() => setLocale('en')}
              >
                EN
              </button>
              <button
                type="button"
                className={styles.langButton}
                aria-pressed={locale === 'fr'}
                lang="fr"
                onClick={() => setLocale('fr')}
              >
                FR
              </button>
            </div>
            <button
              type="button"
              className={styles.iconButton}
              onClick={toggleTheme}
              aria-label={theme === 'light' ? d.nav.switchToDark : d.nav.switchToLight}
              title={theme === 'light' ? d.nav.switchToDark : d.nav.switchToLight}
            >
              {theme === 'light' ? <Moon size={16} aria-hidden="true" /> : <Sun size={16} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
