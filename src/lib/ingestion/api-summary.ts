/**
 * Allowlist mapper for ingestion CLI JSON returned to the browser.
 *
 * The raw Python payload includes `file_records` with absolute `source_path`,
 * `source_filename`, `error_message` and parser diagnostics that can expose
 * local directory structures or document contents. None of those fields are
 * needed by AdminImportClient, so they are never serialized to the browser.
 */

export interface SafePipelineSummary {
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
}

const ALLOWED_STATUSES = new Set(['completed', 'partial', 'failed', 'running', 'dry_run']);
const CODE_RE = /^[a-z0-9_]{1,64}$/i;

function safeCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : 0;
}

export function toSafePipelineSummary(
  raw: unknown,
  mode: string,
  fallbackBatchId?: string,
): SafePipelineSummary {
  const record: Record<string, unknown> =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  const rawBatchId = typeof record.batch_id === 'string' ? record.batch_id : '';
  const batchId = /^[0-9a-f-]{36}$/i.test(rawBatchId)
    ? rawBatchId
    : (fallbackBatchId ?? '');

  const status =
    typeof record.status === 'string' && ALLOWED_STATUSES.has(record.status)
      ? record.status
      : 'completed';

  const errorCode =
    typeof record.error_code === 'string' && CODE_RE.test(record.error_code)
      ? record.error_code
      : null;

  return {
    batch_id: batchId,
    import_mode: mode,
    status,
    files_discovered: safeCount(record.files_discovered),
    files_processed: safeCount(record.files_processed),
    files_failed: safeCount(record.files_failed),
    files_skipped: safeCount(record.files_skipped),
    names_extracted: safeCount(record.names_extracted),
    names_imported: safeCount(record.names_imported),
    duplicates_detected: safeCount(record.duplicates_detected),
    grade_records_imported: safeCount(record.grade_records_imported),
    error_code: errorCode,
    safe_summary: null,
  };
}
