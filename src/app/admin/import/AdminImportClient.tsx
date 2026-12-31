'use client';

import { useCallback, useEffect, useState, useRef } from 'react';
import { useSettings } from '@/components/SettingsProvider';
import { RefreshCw, AlertCircle, Loader2 } from 'lucide-react';
import styles from './admin-import.module.css';

interface ImportFileRecord {
  source_filename: string;
  status: string;
  extraction_status: string;
  names_extracted: number;
  grade_rows_extracted: number;
  warnings_count: number;
  errors_count: number;
  error_message: string | null;
}

interface ImportBatch {
  id: string;
  import_mode: string;
  status: string;
  started_at: string | null;
  completed_at: string | null;
  files_discovered: number;
  files_processed: number;
  files_failed: number;
  files_skipped: number;
  names_extracted: number;
  names_imported: number;
  duplicates_detected: number;
  grade_records_imported: number;
  error_code: string | null;
  file_records: ImportFileRecord[];
}

interface RunResult {
  batch_id: string;
  import_mode: string;
  status: string;
  files_discovered: number;
  files_processed: number;
  files_failed: number;
  files_skipped: number;
  names_extracted: number;
  names_imported: number;
  duplicates_detected: number;
  grade_records_imported: number;
  error_code: string | null;
  safe_summary: string | null;
  file_records: ImportFileRecord[];
}

export function AdminImportClient({
  adminSyncEnabled,
}: {
  adminSyncEnabled: boolean;
}) {
  const { dictionary: d } = useSettings();
  const [batches, setBatches] = useState<ImportBatch[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const refreshRef = useRef<number | null>(null);

  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch('/api/import/history?limit=20', {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = await res.json();
      setBatches(data.batches ?? []);
    } catch {
      // Silent - history is optional UI.
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial mount data fetch
    fetchHistory();
    // Poll every 30s while an import is running.
    if (running) {
      refreshRef.current = window.setInterval(fetchHistory, 30_000);
    }
    return () => {
      if (refreshRef.current) window.clearInterval(refreshRef.current);
    };
  }, [fetchHistory, running]);

  const statusLabel = (status: string) => {
    switch (status) {
      case 'completed': return d.archive.status.active;
      case 'partial': return d.archive.status.review_required;
      case 'failed': return d.archive.status.inaccessible;
      case 'running': return 'Running';
      default: return status;
    }
  };

  const statusClass = (status: string) => {
    switch (status) {
      case 'completed': return 'mark-badge mark-badge--success';
      case 'partial': return 'mark-badge mark-badge--warning';
      case 'failed': return 'mark-badge mark-badge--danger';
      case 'running': return 'mark-badge mark-badge--brand';
      default: return 'mark-badge';
    }
  };

  const handleRun = async (mode: 'dry_run' | 'names_only' | 'full') => {
    setError(null);
    setResult(null);
    setRunning(true);
    try {
      const res = await fetch('/api/import/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? data.message ?? 'Import failed');
        setRunning(false);
        return;
      }
      setResult(data);
      await fetchHistory();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setRunning(false);
    }
  };

  const handleRetry = async (batchId: string) => {
    if (!window.confirm('Retry failed documents from this import batch?')) return;
    setError(null);
    setRunning(true);
    try {
      const res = await fetch('/api/import/retry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ batchId, mode: 'dry_run' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? data.message ?? 'Retry failed');
        setRunning(false);
        return;
      }
      setResult(data.result ?? null);
      await fetchHistory();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Retry failed');
    } finally {
      setRunning(false);
    }
  };

  const modeDisabled = (mode: 'full') => {
    if (mode === 'full' && !adminSyncEnabled) return true;
    return false;
  };

  const modeDescriptions: Record<string, string> = {
    dry_run: 'Process documents and show what would be imported. No database changes.',
    names_only: 'Import student-name candidates and source-document metadata only. No grade records published.',
    full: 'Import names, document metadata and parsed grade records into the development database. Local development only.',
  };

  const modeWarnings: Record<string, string> = {
    dry_run: '',
    names_only: 'Name claims remain self-claimed and unverified.',
    full: 'Full import is restricted to local development environments.',
  };

  return (
    <div className={`mark-container ${styles.page}`}>
      <div className={styles.header}>
        <h1 className={styles.title}>{d.account.adminAccess}</h1>
        <p className={styles.subtitle}>
          {d.archive.title} · Import operations
        </p>
      </div>

      {adminSyncEnabled === false && (
        <div className={`${styles.notice} ${styles['notice--warning']}`}>
          <AlertCircle size={16} className={styles.icon} aria-hidden="true" />
          <span>
            Import operations are disabled in this environment. Enable ADMIN_SYNC_ENABLED
            for local development.
          </span>
        </div>
      )}

      <section className={styles.section} aria-labelledby="run-heading">
        <h2 id="run-heading" className={styles.sectionTitle}>Run import</h2>
        <p className={styles.sectionBody}>
          Select an import mode. All operations require explicit administrator confirmation.
        </p>

        <div className={styles.modeGrid}>
          {['dry_run', 'names_only', 'full'].map((mode) => {
            const disabled = modeDisabled(mode as 'full') || running || !adminSyncEnabled;
            return (
              <button
                key={mode}
                type="button"
                className={styles.modeButton}
                disabled={disabled}
                onClick={() => {
                  if (!window.confirm(`Run ${mode} import? This will process the local archive.`)) return;
                  handleRun(mode as 'dry_run' | 'names_only' | 'full');
                }}
              >
                <div className={styles.modeHeader}>
                  <span className={styles.modeName}>{mode.replace(/_/g, ' ')}</span>
                  {disabled && <span className={styles.modeDisabled}>disabled</span>}
                </div>
                <p className={styles.modeDesc}>{modeDescriptions[mode]}</p>
                {modeWarnings[mode] && (
                  <p className={styles.modeWarning}>{modeWarnings[mode]}</p>
                )}
              </button>
            );
          })}
        </div>

        {running && (
          <div className={styles.loading}>
            <Loader2 className={styles.spinner} aria-hidden="true" />
            <span>Processing archive…</span>
          </div>
        )}

        {error && (
          <div className={`${styles.notice} ${styles['notice--error']}`}>
            <AlertCircle size={16} className={styles.icon} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {result && (
          <div className={styles.resultCard}>
            <div className={styles.resultHead}>
              <span className={styles.resultLabel}>Batch</span>
              <span className="mono">{result.batch_id}</span>
            </div>
            <div className={styles.resultHead}>
              <span className={styles.resultLabel}>Mode</span>
              <span>{result.import_mode}</span>
            </div>
            <div className={styles.resultHead}>
              <span className={styles.resultLabel}>Status</span>
              <span className={statusClass(result.status)}>{statusLabel(result.status)}</span>
            </div>
            <div className={styles.resultHead}>
              <span className={styles.resultLabel}>Files discovered</span>
              <span className="tabular">{result.files_discovered}</span>
            </div>
            <div className={styles.resultHead}>
              <span className={styles.resultLabel}>Files processed</span>
              <span className="tabular">{result.files_processed}</span>
            </div>
            <div className={styles.resultHead}>
              <span className={styles.resultLabel}>Files failed</span>
              <span className="tabular">{result.files_failed}</span>
            </div>
            <div className={styles.resultHead}>
              <span className={styles.resultLabel}>Names extracted</span>
              <span className="tabular">{result.names_extracted}</span>
            </div>
            <div className={styles.resultHead}>
              <span className={styles.resultLabel}>Names imported</span>
              <span className="tabular">{result.names_imported}</span>
            </div>
            <div className={styles.resultHead}>
              <span className={styles.resultLabel}>Duplicates detected</span>
              <span className="tabular">{result.duplicates_detected}</span>
            </div>
            <div className={styles.resultHead}>
              <span className={styles.resultLabel}>Grade records imported</span>
              <span className="tabular">{result.grade_records_imported}</span>
            </div>
            {result.error_code && (
              <div className={styles.resultHead}>
                <span className={styles.resultLabel}>Error code</span>
                <span className="mono">{result.error_code}</span>
              </div>
            )}
          </div>
        )}
      </section>

      <section className={styles.section} aria-labelledby="history-heading">
        <h2 id="history-heading" className={styles.sectionTitle}>Import history</h2>
        <div className={styles.toolbar}>
          <button
            type="button"
            className="mark-button mark-button--quiet"
            onClick={fetchHistory}
            disabled={running}
          >
            <RefreshCw size={14} aria-hidden="true" />
            {d.archive.refresh || 'Refresh'}
          </button>
        </div>

        {batches.length === 0 && (
          <div className={styles.empty}>
            <p>No import batches recorded yet.</p>
          </div>
        )}

        {batches.length > 0 && (
          <div className={styles.tableWrap}>
            <table className="mark-table">
              <thead>
                <tr>
                  <th scope="col">Batch ID</th>
                  <th scope="col">Mode</th>
                  <th scope="col">Status</th>
                  <th scope="col">Started</th>
                  <th scope="col">Files</th>
                  <th scope="col">Names</th>
                  <th scope="col">Duplicates</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((batch) => (
                  <tr key={batch.id}>
                    <td className="mono">{batch.id.slice(0, 12)}…</td>
                    <td>{batch.import_mode}</td>
                    <td>
                      <span className={statusClass(batch.status)}>{statusLabel(batch.status)}</span>
                    </td>
                    <td className="mono">{batch.started_at ?? '—'}</td>
                    <td className="tabular">
                      {batch.files_processed} / {batch.files_discovered}
                    </td>
                    <td className="tabular">{batch.names_imported}</td>
                    <td className="tabular">{batch.duplicates_detected}</td>
                    <td>
                      {batch.status === 'failed' || batch.status === 'partial' ? (
                        <button
                          type="button"
                          className="mark-button mark-button--quiet"
                          onClick={() => handleRetry(batch.id)}
                          disabled={running}
                        >
                          {d.archive.retry || 'Retry failed'}
                        </button>
                      ) : (
                        <span className="mark-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
