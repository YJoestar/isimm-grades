'use client';

import Link from 'next/link';
import { useSettings } from '@/components/SettingsProvider';
import styles from './auth.module.css';

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const { dictionary: d } = useSettings();
  const isSignUp = mode === 'sign-up';

  return (
    <div className={`mark-container ${styles.page}`}>
      <section className={styles.panel} aria-labelledby="auth-title">
        <h1 id="auth-title" className={styles.title}>
          {isSignUp ? d.auth.signUpTitle : d.auth.signInTitle}
        </h1>
        <p className={styles.intro}>
          {isSignUp ? d.auth.signUpIntro : d.auth.signInIntro}
        </p>

        <form className={styles.form} onSubmit={(e) => e.preventDefault()}>
          <div>
            <label htmlFor="auth-email" className="mark-label">
              {d.auth.emailLabel}
            </label>
            <input
              id="auth-email"
              type="email"
              className="mark-input"
              autoComplete="email"
              disabled
            />
          </div>
          <div>
            <label htmlFor="auth-password" className="mark-label">
              {d.auth.passwordLabel}
            </label>
            <input
              id="auth-password"
              type="password"
              className="mark-input"
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              disabled
            />
          </div>
          <button type="submit" className="mark-button mark-button--primary" disabled>
            {isSignUp ? d.auth.signUpAction : d.auth.signInAction}
          </button>
        </form>

        <div className={`mark-notice ${styles.notice}`} role="status">
          <strong>{d.auth.notConfiguredTitle}</strong>
          <p>{d.auth.notConfiguredBody}</p>
        </div>

        {isSignUp && (
          <div className={`mark-notice mark-notice--warning ${styles.warning}`}>
            <p>{d.auth.emailOwnershipWarning}</p>
          </div>
        )}

        <p className={styles.switch}>
          {isSignUp ? d.auth.accountHint : d.auth.createHint}{' '}
          <Link href={isSignUp ? '/sign-in' : '/sign-up'}>
            {isSignUp ? d.auth.signInAction : d.auth.signUpAction}
          </Link>
        </p>
      </section>
    </div>
  );
}
