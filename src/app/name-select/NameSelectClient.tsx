'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSettings } from '@/components/SettingsProvider';
import { Search, Loader2, AlertCircle, CheckCircle, X } from 'lucide-react';
import styles from './name-select.module.css';

interface NameCandidate {
  id: string;
  display_name: string;
  normalized_name: string;
  programme_family_id: string | null;
  academic_level_id: string | null;
  cohort_context: string | null;
  group_context: string | null;
  candidate_status: string;
  source_row_count: number;
}

interface ClaimedName {
  id: string;
  candidate_id: string;
  claim_status: string;
  created_at: string | null;
  revoked_at: string | null;
  student_name_candidates: {
    id: string;
    display_name: string;
    normalized_full_name: string | null;
    programme_family_id: string | null;
    academic_level_id: string | null;
    cohort_context: string | null;
    group_context: string | null;
    candidate_status: string;
  } | null;
}

export function NameSelectClient() {
  const { dictionary: d } = useSettings();
  const router = useRouter();

  const [query, setQuery] = useState('');
  const [candidates, setCandidates] = useState<NameCandidate[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [claimed, setClaimed] = useState<ClaimedName[]>([]);
  const [claimError, setClaimError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const fetchClaimed = useCallback(async () => {
    try {
      const res = await fetch('/api/names/claim', {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      setClaimed(data.claims ?? []);
    } catch {
      // Silent - claimed names are optional UI.
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial mount data fetch
    fetchClaimed();
  }, [fetchClaimed]);

  const searchNames = useCallback(async (q: string, signal?: AbortSignal) => {
    if (q.length < 1) {
      setCandidates([]);
      setSearchError(null);
      return;
    }
    setSearchLoading(true);
    setSearchError(null);
    try {
      const res = await fetch(`/api/names/search?q=${encodeURIComponent(q)}`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal,
      });
      if (signal?.aborted) return;
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setSearchError(err.error ?? 'searchFailed');
        setCandidates([]);
        return;
      }
      const data = await res.json();
      if (signal?.aborted) return;
      setCandidates(data.candidates ?? []);
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      const message = err instanceof Error ? err.message : String(err);
      setSearchError(message);
      setCandidates([]);
    } finally {
      if (!signal?.aborted) setSearchLoading(false);
    }
  }, []);

  useEffect(() => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    searchNames(query.trim(), controller.signal);
    return () => controller.abort();
  }, [query, searchNames]);

  const handleClaim = async (candidateId: string, displayName: string) => {
    if (!window.confirm(`Claim "${displayName}" as your student name?`)) return;
    setClaimingId(candidateId);
    setClaimError(null);
    try {
      const res = await fetch('/api/names/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ candidateId, action: 'claim' }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setClaimError(err.error ?? 'claimFailed');
        setClaimingId(null);
        return;
      }
      await fetchClaimed();
      setClaimingId(null);
      // Small delay so user sees the claim succeed, then redirect.
      setTimeout(() => {
        router.push('/account');
      }, 800);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setClaimError(message);
      setClaimingId(null);
    }
  };

  const handleRevoke = async (claim: ClaimedName) => {
    if (!claim.candidate_id) return;
    if (!window.confirm('Revoke this name claim?')) return;
    try {
      const res = await fetch('/api/names/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ candidateId: claim.candidate_id, action: 'revoke' }),
      });
      if (!res.ok) return;
      await fetchClaimed();
    } catch {
      // Silent.
    }
  };

  const hasClaimed = claimed.some((c) => !c.revoked_at);

  const claimStatusLabel = (status: string) => {
    switch (status) {
      case 'self_claimed_unverified': return d.account.claimUnverified || 'Self-claimed (unverified)';
      case 'verified': return d.account.claimVerified || 'Verified';
      default: return status;
    }
  };

  return (
    <div className={`mark-container ${styles.page}`}>
      <div className={styles.header}>
        <h1 className={styles.title}>{d.account.title}</h1>
        <p className={styles.subtitle}>
          Select your student name from the grade archive to associate it with your account.
        </p>
      </div>

      {hasClaimed && (
        <div className={`${styles.notice} ${styles['notice--success']}`}>
          <CheckCircle size={16} className={styles.icon} aria-hidden="true" />
          <span>
            You have already claimed a name. You can revoke it below or continue to your account.
          </span>
          <button
            type="button"
            className="mark-button mark-button--secondary"
            onClick={() => router.push('/account')}
          >
            Continue to account
          </button>
        </div>
      )}

      <section className={styles.section} aria-labelledby="search-heading">
        <h2 id="search-heading" className={styles.sectionTitle}>Search your name</h2>

        <div className={styles.searchBox}>
          <Search size={16} className={styles.searchIcon} aria-hidden="true" />
          <input
            id="name-search"
            type="text"
            placeholder={d.account.searchPlaceholder || 'Type your full name…'}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={searchLoading}
            autoComplete="off"
          />
          {searchLoading && <Loader2 className={styles.spinner} aria-hidden="true" />}
        </div>

        {searchError && (
          <div className={`${styles.notice} ${styles['notice--error']}`}>
            <AlertCircle size={16} className={styles.icon} aria-hidden="true" />
            <span>{searchError}</span>
          </div>
        )}

        {candidates.length > 0 && (
          <div className={styles.resultsList} role="listbox" aria-label={d.account.nameResults || 'Name search results'}>
            {candidates.map((c) => (
              <button
                key={c.id}
                type="button"
                role="option"
                aria-selected={claimed.some((claim) => claim.candidate_id === c.id && !claim.revoked_at)}
                className={styles.resultItem}
                disabled={claimingId === c.id}
                onClick={() => handleClaim(c.id, c.display_name)}
              >
                <div className={styles.resultName}>{c.display_name}</div>
                <div className={styles.resultMeta}>
                  {c.cohort_context && <span>{c.cohort_context}</span>}
                  {c.group_context && <span>· {c.group_context}</span>}
                  <span>· {c.source_row_count} source row{c.source_row_count !== 1 ? 's' : ''}</span>
                </div>
                {claimingId === c.id && (
                  <Loader2 className={styles.spinner} size={14} aria-hidden="true" />
                )}
              </button>
            ))}
          </div>
        )}
      </section>

      {claimed.length > 0 && (
        <section className={styles.section} aria-labelledby="claimed-heading">
          <h2 id="claimed-heading" className={styles.sectionTitle}>
            {d.account.claimedNames || 'Your name claims'}
          </h2>
          <div className={styles.claimedList}>
            {claimed.map((c) => (
              <div key={c.id} className={styles.claimedItem}>
                <div className={styles.claimedInfo}>
                  <span className={styles.claimedName}>
                    {c.student_name_candidates?.display_name ?? 'Unknown'}
                  </span>
                  <span className={`mark-badge ${c.claim_status === 'verified' ? 'mark-badge--success' : 'mark-badge--warning'}`}>
                    {claimStatusLabel(c.claim_status)}
                  </span>
                </div>
                {!c.revoked_at && (
                  <button
                    type="button"
                    className="mark-button mark-button--quiet"
                    onClick={() => handleRevoke(c)}
                  >
                    <X size={14} aria-hidden="true" />
                    {d.account.revoke || 'Revoke'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {claimError && (
        <div className={`${styles.notice} ${styles['notice--error']}`}>
          <AlertCircle size={16} className={styles.icon} aria-hidden="true" />
          <span>{claimError}</span>
        </div>
      )}
    </div>
  );
}
