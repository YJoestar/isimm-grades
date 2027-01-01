/**
 * Import run API route.
 *
 * Triggers the local ingestion pipeline (dry-run, names-only, or full).
 * Protected: only the configured administrator may run imports (anonymous Auth
 * users are always denied). The pipeline runs in a separate Python process and
 * never knows whether documents came from a local archive or Google Drive.
 */

import { NextResponse } from 'next/server';
import { isAdminUser } from '@/lib/auth/admin';
import { isSameOriginRequest } from '@/lib/auth/csrf';
import { checkRateLimit, clientKeyFromHeaders } from '@/lib/auth/rate-limit';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { getFeatureFlags } from '@/lib/config/flags';
import { persistImport } from '@/lib/ingestion/persist-import';
import { toSafePipelineSummary } from '@/lib/ingestion/api-summary';

const NO_STORE: Record<string, string> = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
};

interface FileRecord {
  source_path: string;
  source_filename: string;
  content_sha256: string;
  byte_size: number;
  page_count: number | null;
  status: string;
  extraction_status: string;
  names_extracted: number;
  grade_rows_extracted: number;
  warnings_count: number;
  errors_count: number;
  error_message: string | null;
  warning_details: unknown;
  error_details: unknown;
}

async function requireAdmin(headers: Headers) {
  const user = await getAuthenticatedUser();
  if (!user) return { error: 'unauthenticated', status: 401 };
  if (!isAdminUser(user)) return { error: 'forbidden', status: 403 };

  const rateKey = `import-run:${clientKeyFromHeaders(headers)}`;
  const limited = checkRateLimit(rateKey, 3, 60_000);
  if (!limited.allowed) {
    return { error: 'rateLimited', status: 429, retryAfter: limited.retryAfterSeconds };
  }

  return { user };
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403, headers: NO_STORE });
  }

  const requestHeaders = new Headers(request.headers);
  const auth = await requireAdmin(requestHeaders);
  if ('error' in auth) {
    const headers: Record<string, string> = { ...NO_STORE };
    if (auth.retryAfter) headers['Retry-After'] = String(auth.retryAfter);
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers });
  }

  const flags = getFeatureFlags();
  // Admin sync import is behind a feature flag. It is enabled for local
  // development only; production requires the privacy/hosting gate.
  if (!flags.adminSync && process.env.NEXT_PUBLIC_VERCEL_ENV !== 'development') {
    return NextResponse.json({ error: 'adminSyncDisabled' }, { status: 403, headers: NO_STORE });
  }

  let body: { mode?: 'dry_run' | 'names_only' | 'full' };
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: 'invalidJson' }, { status: 400, headers: NO_STORE });
  }

  const mode = body.mode ?? 'dry_run';
  if (!['dry_run', 'names_only', 'full'].includes(mode)) {
    return NextResponse.json({ error: 'invalidMode' }, { status: 400, headers: NO_STORE });
  }

  // Full import is only available in explicitly configured local/development.
  if (mode === 'full' && process.env.NEXT_PUBLIC_VERCEL_ENV !== 'development') {
    return NextResponse.json({ error: 'fullImportLocalOnly' }, { status: 403, headers: NO_STORE });
  }

  const archiveRoot = process.env.LOCAL_ARCHIVE_ROOT;
  if (!archiveRoot) {
    return NextResponse.json({ error: 'archiveRootMissing' }, { status: 400, headers: NO_STORE });
  }

  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);

  const python = process.env.PYTHON_BIN || 'python3';
  const cliPath = process.env.INGESTION_CLI_PATH || 'src/ingestion/cli.py';

  const env = {
    ...process.env,
    LOCAL_ARCHIVE_ROOT: archiveRoot,
    IMPORT_MODE: mode,
    INGESTION_ENVIRONMENT: 'local',
  };

  const requestId = crypto.randomUUID();

  try {
    const { stdout } = await execFileAsync(python, [cliPath], {
      env,
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024,
    });
    const result = JSON.parse(stdout);
    if (result.error) {
      console.error('ingestion pipeline reported an error', requestId);
      return NextResponse.json(
        { error: 'pipelineError', requestId },
        { status: 500, headers: NO_STORE },
      );
    }

    let persistedBatchId: string | undefined;

    // Persist import batch record to Supabase using service role (server-only).
    const serviceClient = createServiceRoleClient();
    if (serviceClient) {
      try {
        const { data: batch, error: batchError } = await serviceClient
          .from('import_batches')
          .insert({
            trigger_type: 'manual',
            import_mode: mode,
            environment: 'local',
            status: result.status,
            files_discovered: result.files_discovered,
            files_processed: result.files_processed,
            files_failed: result.files_failed,
            files_skipped: result.files_skipped,
            names_extracted: result.names_extracted,
            names_imported: result.names_imported,
            duplicates_detected: result.duplicates_detected,
            grade_records_imported: result.grade_records_imported,
            error_code: result.error_code,
            safe_summary: result.safe_summary,
          })
          .select('id')
          .single();

        if (batchError || !batch) {
          console.error('import batch insert failed', requestId);
        }
        if (batch?.id) persistedBatchId = batch.id;

        if (!batchError && batch && result.file_records) {
          const fileRows = (result.file_records as FileRecord[]).map((record) => ({
            import_batch_id: batch.id,
            source_path: record.source_path,
            source_filename: record.source_filename,
            content_sha256: record.content_sha256,
            byte_size: record.byte_size,
            page_count: record.page_count,
            status: record.status,
            extraction_status: record.extraction_status,
            names_extracted: record.names_extracted,
            grade_rows_extracted: record.grade_rows_extracted,
            warnings_count: record.warnings_count,
            errors_count: record.errors_count,
            error_message: record.error_message,
            warning_details: record.warning_details,
            error_details: record.error_details,
          }));
          const { error: filesError } = await serviceClient
            .from('import_file_records')
            .insert(fileRows);
          if (filesError) {
            console.error('import file records insert failed', requestId);
          }
        }
        // Persist documents/grades/candidates when pipeline emitted persistence files.
        if (result.persistence_files) {
          const persisted = await persistImport(result, serviceClient);
          if (persisted.errors.length) {
            console.error('persistImport reported errors', requestId, persisted.errors.length);
          }
        }
      } catch {
        // DB persistence failure does not invalidate the pipeline result, and
        // error objects may contain local file paths — log correlation id only.
        console.error('Import batch persistence failed', requestId);
      }
    }

    return NextResponse.json(toSafePipelineSummary(result, mode, persistedBatchId), {
      headers: NO_STORE,
    });
  } catch {
    // execFile errors include command lines and filesystem paths — never echo.
    console.error('ingestion pipeline execution failed', requestId);
    return NextResponse.json(
      { error: 'pipelineFailed', requestId },
      { status: 500, headers: NO_STORE },
    );
  }
}
