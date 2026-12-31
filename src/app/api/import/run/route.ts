'use server';

/**
 * Import run API route.
 *
 * Triggers the local ingestion pipeline (dry-run, names-only, or full).
 * Protected: only the configured administrator may run imports.
 * The pipeline runs in a separate Python process and never knows whether
 * documents came from a local archive or Google Drive.
 */

import { NextResponse } from 'next/server';
import { isAdminUser } from '@/lib/auth/admin';
import { checkRateLimit, clientKeyFromHeaders } from '@/lib/auth/rate-limit';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { getFeatureFlags } from '@/lib/config/flags';
import { persistImport } from '@/lib/ingestion/persist-import';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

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
  const requestHeaders = await new Headers(request.headers);
  const auth = await requireAdmin(requestHeaders);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers: NO_STORE });
  }

  const flags = getFeatureFlags();
  // Admin sync import is behind a feature flag. It is enabled for local
  // development only; production requires the privacy/hosting gate.
  if (!flags.adminSync && process.env.NEXT_PUBLIC_VERCEL_ENV !== 'development') {
    return NextResponse.json(
      { error: 'adminSyncDisabled', message: 'Import operations are disabled in this environment.' },
      { status: 403, headers: NO_STORE },
    );
  }

  let body: { mode?: 'dry_run' | 'names_only' | 'full'; archiveRoot?: string };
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
    return NextResponse.json(
      { error: 'fullImportLocalOnly', message: 'Full local import is only available in development.' },
      { status: 403, headers: NO_STORE },
    );
  }

  const archiveRoot = body.archiveRoot || process.env.LOCAL_ARCHIVE_ROOT;
  if (!archiveRoot) {
    return NextResponse.json(
      { error: 'archiveRootMissing', message: 'LOCAL_ARCHIVE_ROOT is not configured.' },
      { status: 400, headers: NO_STORE },
    );
  }

  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);

  const python = process.env.PYTHON_BIN || 'python3';
  const cliPath = process.env.INGESTION_CLI_PATH || 'src/ingestion/cli.py';

  const env = { ...process.env, LOCAL_ARCHIVE_ROOT: archiveRoot, IMPORT_MODE: mode, INGESTION_ENVIRONMENT: 'local' };

  try {
    const { stdout } = await execFileAsync(python, [cliPath], { env, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
    const result = JSON.parse(stdout);
    if (result.error) {
      return NextResponse.json({ error: 'pipelineError', message: result.error }, { status: 500, headers: NO_STORE });
    }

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

if (!batchError && batch && result.file_records) {
  const fileRows = result.file_records.map((record: FileRecord) => ({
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
          await serviceClient.from('import_file_records').insert(fileRows);
        }
        // Persist documents/grades/candidates when pipeline emitted persistence files.
        if (result.persistence_files) {
          const persisted = await persistImport(result, serviceClient);
          if (persisted.errors.length) {
            console.error('persistImport errors:', persisted.errors);
          }
        }
      } catch (dbErr) {
        // DB persistence failure does not invalidate the pipeline result.
        console.error('Import batch persistence failed:', dbErr);
      }
    }

    return NextResponse.json(result, { headers: NO_STORE });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: 'pipelineFailed', message },
      { status: 500, headers: NO_STORE },
    );
  }
}
