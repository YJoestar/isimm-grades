'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useSettings } from '@/components/SettingsProvider';
import { programmeFamilies, programmeLabel } from '@/data/archive';
import {
  DEFAULT_NAME_SEARCH_MIN_CHARS,
  type NameCandidateDto,
  type SelectedCandidateContext,
} from '@/lib/auth/name-login';
import type { Dictionary, Locale } from '@/lib/i18n/dictionaries';
import styles from './candidate-search-picker.module.css';

export type CandidateOption = NameCandidateDto;

export function candidateOptionFromSelection(
  selection: SelectedCandidateContext,
): NameCandidateDto {
  return {
    id: selection.candidateId,
    displayName: selection.displayName,
    programmeFamilyId: selection.programmeFamilyId,
    programmeLabelEn: null,
    programmeLabelFr: null,
    levelLabel: selection.levelLabel,
    cohortContext: selection.cohortContext,
    groupContext: selection.groupContext,
  };
}

function isCoreFamily(
  value: string | null,
): value is (typeof programmeFamilies)[number] {
  return value !== null && (programmeFamilies as readonly string[]).includes(value);
}

export function buildCandidateContextLine(
  candidate: Pick<
    NameCandidateDto,
    'programmeFamilyId' | 'programmeLabelEn' | 'programmeLabelFr' | 'levelLabel' | 'cohortContext' | 'groupContext'
  >,
  d: Dictionary,
  locale: Locale,
): string {
  const parts: string[] = [];

  if (isCoreFamily(candidate.programmeFamilyId)) {
    parts.push(programmeLabel(candidate.programmeFamilyId, d));
  } else if (candidate.programmeFamilyId) {
    const label =
      locale === 'fr'
        ? candidate.programmeLabelFr ?? candidate.programmeLabelEn
        : candidate.programmeLabelEn ?? candidate.programmeLabelFr;
    parts.push(label ?? programmeLabel(null, d));
  }

  if (candidate.levelLabel) {
    parts.push(`${d.archive.levelLabel}: ${candidate.levelLabel}`);
  }
  if (candidate.cohortContext) {
    parts.push(`${d.auth.cohortLabel}: ${candidate.cohortContext}`);
  }
  if (candidate.groupContext) {
    parts.push(`${d.auth.groupLabel}: ${candidate.groupContext}`);
  }

  return parts.join(' · ');
}

function toSafeCandidateDto(raw: unknown): NameCandidateDto | null {
  if (!raw || typeof raw !== 'object') return null;
  const row = raw as Record<string, unknown>;
  if (typeof row.id !== 'string' || typeof row.displayName !== 'string') return null;
  const strOrNull = (value: unknown): string | null =>
    typeof value === 'string' && value.length > 0 ? value : null;
  return {
    id: row.id,
    displayName: row.displayName,
    programmeFamilyId: strOrNull(row.programmeFamilyId),
    programmeLabelEn: strOrNull(row.programmeLabelEn),
    programmeLabelFr: strOrNull(row.programmeLabelFr),
    levelLabel: strOrNull(row.levelLabel),
    cohortContext: strOrNull(row.cohortContext),
    groupContext: strOrNull(row.groupContext),
  };
}

type SearchStatus =
  | 'idle'
  | 'belowMin'
  | 'loading'
  | 'results'
  | 'empty'
  | 'rateLimited'
  | 'error';

export interface CandidateSearchPickerProps {
  value: NameCandidateDto | null;
  onChange: (candidate: NameCandidateDto | null) => void;
  disabled?: boolean;
  minChars?: number;
  idPrefix?: string;
}

/**
 * Single-input name search + explicit candidate selector.
 * - Never auto-selects: the user must click a suggestion (or already have a
 *   server-loaded selection).
 * - Any manual edit clears the current selection immediately and aborts
 *   in-flight searches; zero network fetches occur below the minimum length.
 * - Renders dictionary strings only — never raw API error text.
 */
export function CandidateSearchPicker({
  value,
  onChange,
  disabled = false,
  minChars = DEFAULT_NAME_SEARCH_MIN_CHARS,
  idPrefix,
}: CandidateSearchPickerProps) {
  const { dictionary: d, locale } = useSettings();
  const reactId = useId();
  const inputId = idPrefix ? `${idPrefix}-name` : `candidate-name-${reactId}`;
  const inputRef = useRef<HTMLInputElement>(null);
  const activeControllerRef = useRef<AbortController | null>(null);
  const sequenceRef = useRef(0);
  const lastRetryNonceRef = useRef(0);

  const [inputValue, setInputValue] = useState(value?.displayName ?? '');
  const [suggestions, setSuggestions] = useState<NameCandidateDto[]>([]);
  const [status, setStatus] = useState<SearchStatus>('idle');
  const [effectiveMin, setEffectiveMin] = useState(minChars);
  const [retryNonce, setRetryNonce] = useState(0);

  // Sync input text when a prefill selection arrives from the server/parent.
  const valueId = value?.id ?? null;
  const valueDisplayName = value?.displayName ?? '';
  useEffect(() => {
    if (valueId && document.activeElement !== inputRef.current) {
      setInputValue(valueDisplayName);
    }
  }, [valueId, valueDisplayName]);

  // React resets a form after a server action completes. Keep picker state in
  // sync so a failed submit does not leave the input blank while state still
  // holds the old query (which would suppress future search requests).
  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form) return;
    const handleReset = () => {
      activeControllerRef.current?.abort();
      activeControllerRef.current = null;
      sequenceRef.current += 1;
      setInputValue('');
      setSuggestions([]);
      setStatus('idle');
      setRetryNonce(0);
      onChange(null);
    };
    form.addEventListener('reset', handleReset);
    return () => form.removeEventListener('reset', handleReset);
  }, [onChange]);

  useEffect(() => {
    const trimmed = inputValue.trim();
    const sequence = ++sequenceRef.current;

    if (disabled || trimmed.length < effectiveMin) {
      activeControllerRef.current?.abort();
      activeControllerRef.current = null;
      const idleTimer = setTimeout(() => {
        if (sequence === sequenceRef.current) {
          setSuggestions([]);
          setStatus(trimmed.length === 0 ? 'idle' : 'belowMin');
        }
      }, 0);
      return () => clearTimeout(idleTimer);
    }

    const isRetry = retryNonce !== lastRetryNonceRef.current;
    lastRetryNonceRef.current = retryNonce;
    let controller: AbortController | null = null;

    const timer = setTimeout(() => {
      controller = new AbortController();
      activeControllerRef.current?.abort();
      activeControllerRef.current = controller;
      setStatus('loading');

      fetch(`/api/names/search?q=${encodeURIComponent(trimmed)}`, {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      })
        .then(async (res) => {
          const body: unknown = await res.json().catch(() => ({}));
          if (controller?.signal.aborted || sequence !== sequenceRef.current) return;

          if (res.status === 400) {
            const errorCode =
              body && typeof body === 'object'
                ? (body as { error?: unknown }).error
                : undefined;
            const minimum =
              body && typeof body === 'object'
                ? (body as { minimum?: unknown }).minimum
                : undefined;
            if (
              errorCode === 'queryTooShort' &&
              typeof minimum === 'number' &&
              Number.isInteger(minimum) &&
              minimum > trimmed.length &&
              minimum <= 120
            ) {
              setEffectiveMin(minimum);
              setSuggestions([]);
              setStatus('belowMin');
              return;
            }
            setSuggestions([]);
            setStatus('error');
            return;
          }

          if (res.status === 429) {
            setSuggestions([]);
            setStatus('rateLimited');
            return;
          }

          if (!res.ok) {
            setSuggestions([]);
            setStatus('error');
            return;
          }

          const rawList =
            body && typeof body === 'object'
              ? (body as { candidates?: unknown }).candidates
              : undefined;
          const nextSuggestions = Array.isArray(rawList)
            ? rawList
                .map(toSafeCandidateDto)
                .filter((item): item is NameCandidateDto => item !== null)
            : [];
          setSuggestions(nextSuggestions);
          setStatus(nextSuggestions.length > 0 ? 'results' : 'empty');
        })
        .catch((error: unknown) => {
          if (controller?.signal.aborted || sequence !== sequenceRef.current) return;
          if ((error as { name?: string } | null)?.name === 'AbortError') return;
          setSuggestions([]);
          setStatus('error');
        });
    }, isRetry ? 0 : 300);

    return () => {
      clearTimeout(timer);
      controller?.abort();
    };
  }, [inputValue, effectiveMin, retryNonce, disabled]);

  function handleInputChange(nextValue: string) {
    activeControllerRef.current?.abort();
    activeControllerRef.current = null;
    sequenceRef.current += 1;
    setInputValue(nextValue);
    setSuggestions([]);
    setRetryNonce(0);

    // Typing invalidates any prior explicit selection immediately.
    onChange(null);

    const length = nextValue.trim().length;
    if (length === 0) setStatus('idle');
    else if (length < effectiveMin) setStatus('belowMin');
    else setStatus('loading');
  }

  function handleSelect(candidate: NameCandidateDto) {
    activeControllerRef.current?.abort();
    activeControllerRef.current = null;
    sequenceRef.current += 1;
    setInputValue(candidate.displayName);
    setSuggestions([]);
    setStatus('idle');
    onChange(candidate);
  }

  function handleChangeSelection() {
    setSuggestions([]);
    setStatus(inputValue.trim().length >= effectiveMin ? 'idle' : 'belowMin');
    onChange(null);
    inputRef.current?.focus();
  }

  function handleRetry() {
    activeControllerRef.current?.abort();
    setRetryNonce((nonce) => nonce + 1);
  }

  const contextOf = (candidate: NameCandidateDto) =>
    buildCandidateContextLine(candidate, d, locale);

  return (
    <div className={styles.picker}>
      <div>
        <label htmlFor={inputId} className="mark-label">
          {d.auth.nameLabel}
        </label>
        <input
          ref={inputRef}
          id={inputId}
          name="name"
          type="text"
          className="mark-input"
          autoComplete="name"
          autoCorrect="off"
          spellCheck={false}
          maxLength={120}
          placeholder={d.auth.namePlaceholder}
          disabled={disabled}
          value={inputValue}
          onChange={(event) => handleInputChange(event.target.value)}
          aria-describedby={`${inputId}-hint`}
        />
        <p id={`${inputId}-hint`} className={styles.hint}>
          {d.auth.searchHintMin.replace('{minimum}', String(effectiveMin))}
        </p>
      </div>

      {status === 'loading' && !value && (
        <p className={styles.hint} role="status">
          {d.auth.searchLoading}
        </p>
      )}

      {!value && status === 'empty' && (
        <div className="mark-notice" role="status">
          <p>{d.auth.searchEmpty}</p>
        </div>
      )}

      {!value && status === 'rateLimited' && (
        <div className="mark-notice mark-notice--warning" role="alert">
          <div className={styles.retryRow}>
            <p>{d.auth.searchRateLimited}</p>
            <button
              type="button"
              className="mark-button mark-button--quiet"
              onClick={handleRetry}
              disabled={disabled}
            >
              {d.auth.searchRetry}
            </button>
          </div>
        </div>
      )}

      {!value && status === 'error' && (
        <div className="mark-notice mark-notice--warning" role="alert">
          <div className={styles.retryRow}>
            <p>{d.auth.searchFailed}</p>
            <button
              type="button"
              className="mark-button mark-button--quiet"
              onClick={handleRetry}
              disabled={disabled}
            >
              {d.auth.searchRetry}
            </button>
          </div>
        </div>
      )}

      {!value && status === 'results' && suggestions.length > 0 && (
        <ul className={styles.suggestions} aria-label={d.auth.suggestionsLabel}>
          {suggestions.map((candidate) => {
            const contextLine = contextOf(candidate);
            return (
              <li key={candidate.id}>
                <button
                  type="button"
                  className={styles.suggestion}
                  onClick={() => handleSelect(candidate)}
                >
                  <span className={styles.suggestionName}>{candidate.displayName}</span>
                  {contextLine && <span className={styles.suggestionContext}>{contextLine}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {value && (
        <div className={`mark-notice mark-notice--accent ${styles.selectedCard}`} role="status">
          <p className={styles.selectedLabel}>{d.auth.selectedLabel}</p>
          <p className={styles.selectedName}>
            <strong>{value.displayName}</strong>
          </p>
          {contextOf(value) && <p className={styles.hint}>{contextOf(value)}</p>}
          <span className="mark-badge mark-badge--warning">{d.auth.claimUnverified}</span>
          <div className={styles.selectedActions}>
            <button
              type="button"
              className="mark-button mark-button--quiet"
              onClick={handleChangeSelection}
              disabled={disabled}
            >
              {d.auth.changeSelection}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
