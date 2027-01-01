'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSettings } from '@/components/SettingsProvider';
import {
  buildCandidateContextLine,
  CandidateSearchPicker,
  candidateOptionFromSelection,
} from '@/components/CandidateSearchPicker';
import type { NameCandidateDto, SelectedCandidateContext } from '@/lib/auth/name-login';
import styles from './name-select.module.css';

interface NameSelectClientProps {
  initialSelection: SelectedCandidateContext | null;
  selectionLoadFailed: boolean;
  minChars?: number;
}

interface Feedback {
  tone: 'success' | 'error' | 'session';
  text: string;
}

export function NameSelectClient({
  initialSelection,
  selectionLoadFailed,
  minChars,
}: NameSelectClientProps) {
  const { dictionary: d, locale } = useSettings();
  const router = useRouter();

  // Local overrides apply only until router.refresh() delivers new server props.
  const [savedOverride, setSavedOverride] = useState<{
    base: SelectedCandidateContext | null;
    value: SelectedCandidateContext | null;
  } | null>(null);
  const currentSelection =
    savedOverride && savedOverride.base === initialSelection
      ? savedOverride.value
      : initialSelection;

  const [draft, setDraft] = useState<NameCandidateDto | null>(null);
  const [busy, setBusy] = useState<'claim' | 'clear' | 'reload' | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [loadErrorVisible, setLoadErrorVisible] = useState(selectionLoadFailed);

  const currentContext = currentSelection
    ? buildCandidateContextLine(candidateOptionFromSelection(currentSelection), d, locale)
    : '';

  async function sendSelection(action: 'claim' | 'clear') {
    if (action === 'claim' && !draft) return;
    setBusy(action);
    setFeedback(null);
    try {
      const res = await fetch('/api/names/claim', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(
          action === 'claim' ? { candidateId: draft?.id, action: 'claim' } : { action: 'clear' },
        ),
      });
      const body: Record<string, unknown> = await res.json().catch(() => ({}));
      const code = typeof body?.error === 'string' ? body.error : '';

      if (res.status === 401 || code === 'unauthenticated') {
        setFeedback({ tone: 'session', text: d.account.sessionUnavailable });
        return;
      }
      if (res.status === 429 || code === 'rateLimited') {
        setFeedback({ tone: 'error', text: d.auth.rateLimited });
        return;
      }
      if (res.status === 409 || code === 'candidateUnavailable') {
        setFeedback({ tone: 'error', text: d.auth.candidateUnavailable });
        return;
      }
      if (res.status === 401 || code === 'unauthenticated') {
        setFeedback({ tone: 'error', text: d.auth.anonymousAuthFailed });
        router.push('/sign-in');
        return;
      }
      if (res.status === 403 || code === 'forbidden') {
        setFeedback({ tone: 'error', text: d.auth.selectionSaveFailed });
        return;
      }
      if (res.status === 503 || code === 'serviceUnavailable' || code === 'selectionUnavailable') {
        setFeedback({ tone: 'error', text: d.auth.serviceUnavailable });
        return;
      }
      if (!res.ok) {
        setFeedback({ tone: 'error', text: d.auth.selectionSaveFailed });
        return;
      }

      if (body.selectionReloadFailed === true) {
        setDraft(null);
        setFeedback({
          tone: 'success',
          text: action === 'claim' ? d.auth.selectionUpdated : d.auth.selectionCleared,
        });
        router.refresh();
        return;
      }

      const nextSelection =
        body.selection && typeof body.selection === 'object'
          ? (body.selection as SelectedCandidateContext)
          : null;
      setSavedOverride({ base: initialSelection, value: nextSelection });
      setLoadErrorVisible(false);
      setDraft(null);
      setFeedback({
        tone: 'success',
        text: action === 'claim' ? d.auth.selectionUpdated : d.auth.selectionCleared,
      });
      router.refresh();
    } catch {
      setFeedback({ tone: 'error', text: d.auth.selectionSaveFailed });
    } finally {
      setBusy(null);
    }
  }

  async function reloadSelection() {
    setBusy('reload');
    try {
      const res = await fetch('/api/names/claim', {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      const body: Record<string, unknown> = await res.json().catch(() => ({}));
      if (res.ok && 'selection' in body && body.selectionReloadFailed !== true) {
        const nextSelection =
          body.selection && typeof body.selection === 'object'
            ? (body.selection as SelectedCandidateContext)
            : null;
        setSavedOverride({ base: initialSelection, value: nextSelection });
        setLoadErrorVisible(false);
      }
      router.refresh();
    } catch {
      // Keep the recoverable error notice visible.
    } finally {
      setBusy(null);
    }
  }

  const showLoadError = loadErrorVisible && !feedback;

  return (
    <div className={`mark-container ${styles.page}`}>
      <header className={styles.header}>
        <h1 className={styles.title}>{d.auth.changeSelectionTitle}</h1>
        <p className={styles.subtitle}>{d.auth.changeSelectionIntro}</p>
      </header>

      <section className={styles.section} aria-labelledby="current-selection-heading">
        <h2 id="current-selection-heading" className={styles.sectionTitle}>
          {d.auth.currentSelectionLabel}
        </h2>

        {showLoadError && (
          <div className={`mark-notice mark-notice--warning ${styles.noticeBlock}`} role="alert">
            <p>{d.auth.selectionLoadFailed}</p>
            <div className={styles.noticeActions}>
              <button
                type="button"
                className="mark-button mark-button--secondary"
                onClick={reloadSelection}
                disabled={busy !== null}
              >
                {d.auth.retry}
              </button>
            </div>
          </div>
        )}

        {currentSelection ? (
          <div className={`mark-notice mark-notice--accent ${styles.currentCard}`}>
            <p className={styles.currentName}>{currentSelection.displayName}</p>
            {currentContext && <p className={styles.contextLine}>{currentContext}</p>}
            <span className="mark-badge mark-badge--warning">{d.auth.claimUnverified}</span>
            <p className={styles.contextLine}>{d.auth.temporarySessionShort}</p>
          </div>
        ) : (
          !showLoadError && <p className={styles.subtitle}>{d.auth.noneSelected}</p>
        )}
      </section>

      <section className={styles.section} aria-label={d.auth.nameLabel}>
        <CandidateSearchPicker
          value={draft}
          onChange={setDraft}
          minChars={minChars}
          disabled={busy !== null}
          idPrefix="name-select"
        />

        <div className={styles.actionsRow}>
          <button
            type="button"
            className="mark-button mark-button--primary"
            disabled={
              !draft ||
              busy !== null ||
              (currentSelection !== null && draft.id === currentSelection.candidateId)
            }
            onClick={() => sendSelection('claim')}
          >
            {busy === 'claim' ? d.auth.savingSelection : d.auth.saveSelectionAction}
          </button>

          <button
            type="button"
            className="mark-button mark-button--secondary"
            disabled={!currentSelection || busy !== null}
            onClick={() => sendSelection('clear')}
          >
            {busy === 'clear' ? d.auth.clearingSelection : d.auth.clearSelectionAction}
          </button>
        </div>

        {feedback && (
          <div
            className={`mark-notice ${
              feedback.tone === 'success' ? 'mark-notice--accent' : 'mark-notice--warning'
            } ${styles.noticeBlock}`}
            style={{ marginTop: 'var(--space-4)' }}
            role={feedback.tone === 'success' ? 'status' : 'alert'}
          >
            <p>{feedback.text}</p>
            {feedback.tone === 'session' && (
              <div className={styles.noticeActions}>
                <Link href="/sign-in" className="mark-button mark-button--secondary">
                  {d.nav.signIn}
                </Link>
              </div>
            )}
          </div>
        )}
      </section>

      <div className={styles.footerLinks}>
        <Link href="/account" className="mark-button mark-button--quiet">
          {d.auth.backToAccount}
        </Link>
      </div>
    </div>
  );
}
