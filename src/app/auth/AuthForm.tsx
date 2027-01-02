'use client';

import { useActionState, useState } from 'react';
import { useSettings } from '@/components/SettingsProvider';
import { CandidateSearchPicker } from '@/components/CandidateSearchPicker';
import { isSupabasePublicConfigured } from '@/lib/supabase/config';
import type { NameCandidateDto } from '@/lib/auth/name-login';
import { signInAction, type AuthActionState } from './actions';
import styles from './auth.module.css';

const initialState: AuthActionState = {};

export function AuthForm({ minChars }: { minChars?: number }) {
  const { dictionary: d } = useSettings();
  const configured = isSupabasePublicConfigured();
  const [state, formAction, isPending] = useActionState(signInAction, initialState);
  const [selected, setSelected] = useState<NameCandidateDto | null>(null);

  const errorText = state.message
    ? state.message in d.auth
      ? d.auth[state.message]
      : d.auth.serviceUnavailable
    : null;

  return (
    <div className={`mark-container ${styles.page}`}>
      <section className={styles.panel} aria-labelledby="auth-title">
        <h1 id="auth-title" className={styles.title}>
          {d.auth.signInTitle}
        </h1>
        <p className={styles.intro}>{d.auth.signInIntro}</p>

        <p className={`mark-notice mark-notice--accent ${styles.noticeBox}`} role="note">
          {d.auth.sessionNotice}
        </p>

        <form className={styles.form} action={formAction}>
          <CandidateSearchPicker
            value={selected}
            onChange={setSelected}
            minChars={minChars}
            disabled={!configured || isPending}
            idPrefix="auth"
          />

          <input type="hidden" name="candidateId" value={selected?.id ?? ''} />

          {!selected && <p className={styles.fieldHint}>{d.auth.selectionRequired}</p>}

          {errorText && (
            <div className="mark-notice mark-notice--warning" role="alert">
              <p>{errorText}</p>
            </div>
          )}

          <button
            type="submit"
            className="mark-button mark-button--primary"
            disabled={isPending || !configured || !selected}
          >
            {isPending ? d.auth.pending : d.auth.signInAction}
          </button>
        </form>

        <p className={styles.privacy}>{d.auth.privacyNotice}</p>

        {!configured && (
          <div className={`mark-notice ${styles.notice}`} role="status">
            <strong>{d.auth.notConfiguredTitle}</strong>
            <p>{d.auth.notConfiguredBody}</p>
          </div>
        )}
      </section>
    </div>
  );
}
