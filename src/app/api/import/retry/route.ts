/**
 * Import retry API route.
 *
 * Retries failed documents from a specific import batch. Admin-only (anonymous
 * Auth users are always denied). Re-runs the pipeline restricted to previously
 * failed files.
 */

import { NextResponse } from 'next/server';
import { isAdminUser } from '@/lib/auth/admin';
import { isSameOriginRequest } from '@/lib/auth/csrf';
import { isValidUuid } from '@/lib/auth/name-login';
import { checkRateLimit, clientKeyFromHeaders } from '@/lib/auth/rate-limit';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import { getAuthenticatedUser } from '@/lib/supabase/server';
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

  const rateKey = `import-retry:${clientKeyFromHeaders(headers)}`;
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

  let body: { batchId?: string; mode?: 'dry_run' | 'names_only' | 'full' };
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: 'invalidJson' }, { status: 400, headers: NO_STORE });
  }

  const batchId = typeof body.batchId === 'string' ? body.batchId.trim() : '';
  if (!batchId || !isValidUuid(batchId)) {
    return NextResponse.json({ error: 'batchIdRequired' }, { status: 400, headers: NO_STORE });
  }

  const mode = body.mode ?? 'dry_run';
  if (!['dry_run', 'names_only', 'full'].includes(mode)) {
    return NextResponse.json({ error: 'invalidMode' }, { status: 400, headers: NO_STORE });
  }

  const serviceClient = createServiceRoleClient();
  if (!serviceClient) {
    return NextResponse.json({ error: 'serviceUnavailable' }, { status: 503, headers: NO_STORE });
  }

  // Fetch failed file records for this batch. Paths are used only server-side
  // as CLI arguments and are never returned in the HTTP response.
  const { data: failedRecords, error: recordsError } = await serviceClient
    .from('import_file_records')
    .select('source_path, source_filename, content_sha256, byte_size, page_count, status, extraction_status, error_message, warning_details, error_details')
    .eq('import_batch_id', batchId)
    .in('status', ['failed', 'review_required']);

  const requestId = crypto.randomUUID();

  if (recordsError) {
    console.error('import retry record lookup failed', requestId);
    return NextResponse.json(
      { error: 'queryFailed', requestId },
      { status: 500, headers: NO_STORE },
    );
  }

  if (!failedRecords || failedRecords.length === 0) {
    return NextResponse.json(
      { message: 'noFailedRecords', batchId, retried: 0 },
      { headers: NO_STORE },
    );
  }

  // Retry: re-run pipeline on the archive root for the same mode. The
  // pipeline is idempotent - re-processing the same content hash will not
  // create duplicates due to unique constraints on document versions.
  const { execFile } = await import('node:child_process');
  const { promisify } = await import('node:util');
  const execFileAsync = promisify(execFile);

  const python = process.env.PYTHON_BIN || 'python3';
  const cliPath = process.env.INGESTION_CLI_PATH || 'src/ingestion/cli.py';
  const archiveRoot = process.env.LOCAL_ARCHIVE_ROOT;
  if (!archiveRoot) {
    return NextResponse.json({ error: 'archiveRootMissing' }, { status: 400, headers: NO_STORE });
  }

  const retryPaths = failedRecords.map((record) => record.source_path);
  const env = {
    ...process.env,
    LOCAL_ARCHIVE_ROOT: archiveRoot,
    INGESTION_RETRY_PATHS: JSON.stringify(retryPaths),
    IMPORT_MODE: mode,
    INGESTION_ENVIRONMENT: 'local',
  };

  try {
    const { stdout } = await execFileAsync(python, [cliPath], {
      env,
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024,
    });
    const result = JSON.parse(stdout);
    if (result.error) {
      console.error('ingestion retry pipeline reported an error', requestId);
      return NextResponse.json(
        { error: 'pipelineError', requestId },
        { status: 500, headers: NO_STORE },
      );
    }

    // Persist retry batch record.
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

      if (batchError) {
        console.error('retry batch insert failed', requestId);
      }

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
          console.error('retry file records insert failed', requestId);
        }
      }
    } catch {
      console.error('Retry batch persistence failed', requestId);
    }

    return NextResponse.json(
      { retried: failedRecords.length, result: toSafePipelineSummary(result, mode) },
      { headers: NO_STORE },
    );
  } catch {
    console.error('ingestion retry execution failed', requestId);
    return NextResponse.json(
      { error: 'pipelineFailed', requestId },
      { status: 500, headers: NO_STORE },
    );
  }
}
