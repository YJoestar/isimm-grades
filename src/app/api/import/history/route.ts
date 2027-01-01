/**
 * Import history API route.
 *
 * Lists previous import batches with non-sensitive file record counters.
 * Admin-only. Never returns local file paths, filenames or parser error text.
 */

import { NextResponse } from 'next/server';
import { isAdminUser } from '@/lib/auth/admin';
import { checkRateLimit, clientKeyFromHeaders } from '@/lib/auth/rate-limit';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import { getAuthenticatedUser } from '@/lib/supabase/server';

const NO_STORE: Record<string, string> = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
};

interface ImportBatch {
  id: string;
  [key: string]: unknown;
}

interface ImportFileRecord {
  import_batch_id: string;
  [key: string]: unknown;
}

async function requireAdmin(headers: Headers) {
  const user = await getAuthenticatedUser();
  if (!user) return { error: 'unauthenticated', status: 401 };
  if (!isAdminUser(user)) return { error: 'forbidden', status: 403 };

  const rateKey = `import-history:${clientKeyFromHeaders(headers)}`;
  const limited = checkRateLimit(rateKey, 10, 60_000);
  if (!limited.allowed) {
    return { error: 'rateLimited', status: 429, retryAfter: limited.retryAfterSeconds };
  }

  return { user };
}

export async function GET(request: Request) {
  const requestHeaders = new Headers(request.headers);
  const auth = await requireAdmin(requestHeaders);
  if ('error' in auth) {
    const headers: Record<string, string> = { ...NO_STORE };
    if (auth.retryAfter) headers['Retry-After'] = String(auth.retryAfter);
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers });
  }

  const serviceClient = createServiceRoleClient();
  if (!serviceClient) {
    return NextResponse.json({ error: 'serviceUnavailable' }, { status: 503, headers: NO_STORE });
  }

  const { searchParams } = new URL(request.url);
  const requestedLimit = Number.parseInt(searchParams.get('limit') ?? '20', 10);
  const requestedOffset = Number.parseInt(searchParams.get('offset') ?? '0', 10);
  const limit = Number.isFinite(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 100) : 20;
  const offset = Number.isFinite(requestedOffset) ? Math.max(requestedOffset, 0) : 0;
  const requestId = crypto.randomUUID();

  try {
    const { data: batches, error } = await serviceClient
      .from('import_batches')
      .select(`
        id,
        trigger_type,
        import_mode,
        environment,
        status,
        started_at,
        completed_at,
        files_discovered,
        files_processed,
        files_failed,
        files_skipped,
        names_extracted,
        names_imported,
        duplicates_detected,
        grade_records_imported,
        error_code,
        safe_summary,
        created_at
      `)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('import history batches query failed', requestId);
      return NextResponse.json(
        { error: 'queryFailed', requestId },
        { status: 500, headers: NO_STORE },
      );
    }

    const batchIds = (batches ?? []).map((b: ImportBatch) => b.id);
    const fileRecords: ImportFileRecord[] = [];
    if (batchIds.length > 0) {
      // Explicit non-identifying columns only: no source_path, source_filename,
      // error_message, warning_details or error_details.
      const { data: records, error: recordsError } = await serviceClient
        .from('import_file_records')
        .select(`
          id,
          import_batch_id,
          byte_size,
          page_count,
          status,
          extraction_status,
          names_extracted,
          grade_rows_extracted,
          warnings_count,
          errors_count,
          created_at
        `)
        .in('import_batch_id', batchIds)
        .order('created_at', { ascending: false });

      if (recordsError) {
        console.error('import history file records query failed', requestId);
        return NextResponse.json(
          { error: 'queryFailed', requestId },
          { status: 500, headers: NO_STORE },
        );
      }
      for (const record of records ?? []) fileRecords.push(record as ImportFileRecord);
    }

    // Attach file records to batches.
    const byBatch = new Map<string, ImportFileRecord[]>();
    for (const record of fileRecords) {
      const bucket = byBatch.get(record.import_batch_id) ?? [];
      bucket.push(record);
      byBatch.set(record.import_batch_id, bucket);
    }

    const result = (batches ?? []).map((batch: ImportBatch) => ({
      ...batch,
      file_records: byBatch.get(batch.id) ?? [],
    }));

    return NextResponse.json({ batches: result, count: result.length }, { headers: NO_STORE });
  } catch {
    console.error('import history failed unexpectedly', requestId);
    return NextResponse.json(
      { error: 'queryFailed', requestId },
      { status: 500, headers: NO_STORE },
    );
  }
}
