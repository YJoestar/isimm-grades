'use server';

/**
 * Import history API route.
 *
 * Lists previous import batches with their file records. Admin-only.
 * Returns operational metrics only (no student PII).
 */

import { NextResponse } from 'next/server';
import { isAdminUser } from '@/lib/auth/admin';
import { checkRateLimit, clientKeyFromHeaders } from '@/lib/auth/rate-limit';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import { getAuthenticatedUser } from '@/lib/supabase/server';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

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
  const requestHeaders = await new Headers(request.headers);
  const auth = await requireAdmin(requestHeaders);
  if ('error' in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers: NO_STORE });
  }

  const serviceClient = createServiceRoleClient();
  if (!serviceClient) {
    return NextResponse.json({ error: 'serviceUnavailable' }, { status: 503, headers: NO_STORE });
  }

  const { searchParams } = new URL(request.url);
  const limit = Math.min(parseInt(searchParams.get('limit') ?? '20', 10), 100);
  const offset = Math.max(parseInt(searchParams.get('offset') ?? '0', 10), 0);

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
      return NextResponse.json({ error: 'queryFailed', message: error.message }, { status: 500, headers: NO_STORE });
    }

    const batchIds = (batches ?? []).map((b: ImportBatch) => b.id);
    const fileRecords: ImportFileRecord[] = [];
    if (batchIds.length > 0) {
      const { data: records, error: recordsError } = await serviceClient
        .from('import_file_records')
        .select('*')
        .in('import_batch_id', batchIds)
        .order('created_at', { ascending: false });

      if (!recordsError) {
        for (const record of records ?? []) fileRecords.push(record as ImportFileRecord);
      }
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
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: 'queryFailed', message },
      { status: 500, headers: NO_STORE },
    );
  }
}
