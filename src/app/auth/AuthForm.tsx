'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { useSettings } from '@/components/SettingsProvider';
import { isSupabasePublicConfigured } from '@/lib/supabase/config';
import { signInAction, signUpAction, type AuthActionState } from './actions';
import styles from './auth.module.css';

const initialState: AuthActionState = {};

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const { dictionary: d } = useSettings();
  const isSignUp = mode === 'sign-up';
  const configured = isSupabasePublicConfigured();
  const [state, formAction, isPending] = useActionState(
    isSignUp ? signUpAction : signInAction,
    initialState,
  );

  return (
    <div className={`mark-container ${styles.page}`}>
      <section className={styles.panel} aria-labelledby="auth-title">
        <h1 id="auth-title" className={styles.title}>
          {isSignUp ? d.auth.signUpTitle : d.auth.signInTitle}
        </h1>
        <p className={styles.intro}>
          {isSignUp ? d.auth.signUpIntro : d.auth.signInIntro}
        </p>

        {state.message && (
          <div
            className={`mark-notice ${state.tone === 'success' ? 'mark-notice--accent' : 'mark-notice--warning'} ${styles.notice}`}
            role={state.tone === 'error' ? 'alert' : 'status'}
          >
            <p>{d.auth[state.message]}</p>
          </div>
        )}

        <form className={styles.form} action={formAction}>
          <div>
            <label htmlFor="auth-email" className="mark-label">
              {d.auth.emailLabel}
            </label>
            <input
              id="auth-email"
              name="email"
              type="email"
              className="mark-input"
              autoComplete="email"
              required
              disabled={!configured || isPending}
            />
          </div>
          <div>
            <label htmlFor="auth-password" className="mark-label">
              {d.auth.passwordLabel}
            </label>
            <input
              id="auth-password"
              name="password"
              type="password"
              className="mark-input"
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              minLength={8}
              required
              disabled={!configured || isPending}
            />
          </div>
          <button
            type="submit"
            className="mark-button mark-button--primary"
            disabled={!configured || isPending}
          >
            {isPending
              ? d.auth.pending
              : isSignUp
                ? d.auth.signUpAction
                : d.auth.signInAction}
          </button>
        </form>

        {!configured && (
          <div className={`mark-notice ${styles.notice}`} role="status">
            <strong>{d.auth.notConfiguredTitle}</strong>
            <p>{d.auth.notConfiguredBody}</p>
          </div>
        )}

        {isSignUp && (
          <div className={`mark-notice mark-notice--warning ${styles.warning}`}>
            <p>{d.auth.emailOwnershipWarning}</p>
            <p>{d.auth.confirmationNotice}</p>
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
