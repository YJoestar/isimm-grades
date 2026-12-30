'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Menu, Moon, Sun, UserRound, X } from 'lucide-react';
import { signOutAction } from '@/app/auth/actions';
import { BrandMark } from './BrandMark';
import { useSettings } from './SettingsProvider';
import styles from './SiteHeader.module.css';

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const { dictionary: d, locale, setLocale, theme, toggleTheme } = useSettings();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const menuRef = useRef<HTMLDialogElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  useEffect(() => {
    const dialog = menuRef.current;
    if (!dialog) return;
    const onClose = () => setMenuOpen(false);
    dialog.addEventListener('close', onClose);
    return () => dialog.removeEventListener('close', onClose);
  }, []);

  useEffect(() => {
    const dialog = menuRef.current;
    if (!dialog) return;
    if (menuOpen && !dialog.open) dialog.showModal();
    else if (!menuOpen && dialog.open) dialog.close();
  }, [menuOpen]);

  useEffect(() => {
    if (!accountOpen) return;
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (
        target &&
        !accountRef.current?.contains(target) &&
        !accountButtonRef.current?.contains(target)
      ) {
        setAccountOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountOpen(false);
        accountButtonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [accountOpen]);

  return (
    <header className={styles.header}>
      <div className={`mark-container ${styles.inner}`}>
        <Link href="/" className={styles.brand} aria-label={d.brand.homeLink}>
          <BrandMark size={24} title={d.brand.markLabel} />
          <span className={styles.wordmark}>
            <span className={styles.name}>{d.brand.name}</span>
            <span className={styles.descriptor}>{d.brand.descriptor}</span>
          </span>
        </Link>

        <nav className={styles.nav} aria-label={d.nav.main}>
          <Link
            href="/results"
            className={`${styles.navLink} ${isActive('/results') ? styles.active : ''}`}
            aria-current={isActive('/results') ? 'page' : undefined}
          >
            {d.nav.results}
          </Link>
          <Link
            href="/archive"
            className={`${styles.navLink} ${isActive('/archive') ? styles.active : ''}`}
            aria-current={isActive('/archive') ? 'page' : undefined}
          >
            {d.nav.archive}
          </Link>
        </nav>

        <div className={styles.controls}>
          <div className={styles.langGroup} role="group" aria-label={d.nav.language}>
            <button
              type="button"
              className={styles.langButton}
              lang="en"
              aria-pressed={locale === 'en'}
              onClick={() => setLocale('en')}
            >
              EN
            </button>
            <button
              type="button"
              className={styles.langButton}
              lang="fr"
              aria-pressed={locale === 'fr'}
              onClick={() => setLocale('fr')}
            >
              FR
            </button>
          </div>

          <button
            type="button"
            className={styles.iconButton}
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? d.nav.switchToLight : d.nav.switchToDark}
            title={theme === 'dark' ? d.nav.switchToLight : d.nav.switchToDark}
          >
            {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
          </button>

          {signedIn ? (
            <div className={styles.accountWrap}>
              <button
                ref={accountButtonRef}
                type="button"
                className={styles.accountButton}
                aria-expanded={accountOpen}
                aria-controls="account-popover"
                onClick={() => setAccountOpen((open) => !open)}
              >
                <UserRound size={16} aria-hidden="true" />
                {d.nav.account}
              </button>
              {accountOpen && (
                <div
                  ref={accountRef}
                  id="account-popover"
                  className={styles.accountPopover}
                  role="group"
                  aria-label={d.account.title}
                >
                  <p className={styles.accountStatus}>{d.account.signedInBadge}</p>
                  <Link href="/account" onClick={() => setAccountOpen(false)}>
                    {d.nav.account}
                  </Link>
                  <form action={signOutAction}>
                    <button type="submit">{d.auth.signOutAction}</button>
                  </form>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/sign-in"
              className={styles.signInLink}
              aria-current={pathname === '/sign-in' ? 'page' : undefined}
            >
              {d.nav.signIn}
            </Link>
          )}

          <button
            type="button"
            className={styles.menuButton}
            onClick={() => setMenuOpen(true)}
            aria-label={d.nav.openMenu}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
          >
            <Menu size={20} aria-hidden="true" />
          </button>
        </div>
      </div>

      <dialog
        ref={menuRef}
        id="mobile-menu"
        className={styles.mobileMenu}
        aria-labelledby="mobile-menu-title"
      >
        <div className={styles.mobileMenuHead}>
          <h2 id="mobile-menu-title">{d.nav.main}</h2>
          <button
            type="button"
            onClick={() => menuRef.current?.close()}
            aria-label={d.nav.closeMenu}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <nav aria-label={d.nav.main}>
          <Link
            href="/results"
            onClick={() => setMenuOpen(false)}
            aria-current={pathname === '/results' ? 'page' : undefined}
          >
            {d.nav.results}
          </Link>
          <Link
            href="/archive"
            onClick={() => setMenuOpen(false)}
            aria-current={pathname === '/archive' ? 'page' : undefined}
          >
            {d.nav.archive}
          </Link>
          {signedIn ? (
            <Link href="/account" onClick={() => setMenuOpen(false)}>
              {d.nav.account}
            </Link>
          ) : (
            <Link href="/sign-in" onClick={() => setMenuOpen(false)}>
              {d.nav.signIn}
            </Link>
          )}
        </nav>

        <div className={styles.mobileMenuSection}>
          <p className={styles.mobileMenuLabel}>{d.nav.language}</p>
          <div className={styles.langGroup} role="group" aria-label={d.nav.language}>
            <button
              type="button"
              className={styles.langButton}
              lang="en"
              aria-pressed={locale === 'en'}
              onClick={() => setLocale('en')}
            >
              EN
            </button>
            <button
              type="button"
              className={styles.langButton}
              lang="fr"
              aria-pressed={locale === 'fr'}
              onClick={() => setLocale('fr')}
            >
              FR
            </button>
          </div>
          <button type="button" className={styles.menuAction} onClick={toggleTheme}>
            {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
            {theme === 'dark' ? d.nav.switchToLight : d.nav.switchToDark}
          </button>
        </div>

        <div className={styles.mobileMenuSection}>
          {signedIn ? (
            <>
              <Link href="/account" onClick={() => setMenuOpen(false)}>
                {d.account.title}
              </Link>
              <form action={signOutAction}>
                <button type="submit">{d.auth.signOutAction}</button>
              </form>
            </>
          ) : (
            <Link href="/sign-in" onClick={() => setMenuOpen(false)}>
              {d.nav.signIn}
            </Link>
          )}
        </div>
      </dialog>
    </header>
  );
}