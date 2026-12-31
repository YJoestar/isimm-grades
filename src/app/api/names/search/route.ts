'use server';

/**
 * Name search API route.
 *
 * Authenticated, rate-limited, bounded server endpoint for searching
 * student name candidates. Returns only name + minimal disambiguating
 * context. Never returns grades, CIN, or matricule.
 */

import { NextResponse } from 'next/server';
import { checkRateLimit, clientKeyFromHeaders } from '@/lib/auth/rate-limit';
import { createServiceRoleClient } from '@/lib/supabase/admin';
import { getAuthenticatedUser } from '@/lib/supabase/server';

const NO_STORE = { 'Cache-Control': 'private, no-store' };
const MIN_QUERY_LENGTH = parseInt(process.env.NAME_SEARCH_MIN_CHARS ?? '3', 10);
const MAX_RESULTS = parseInt(process.env.NAME_SEARCH_MAX_RESULTS ?? '15', 10);
const RATE_LIMIT_PER_MINUTE = parseInt(process.env.NAME_SEARCH_RATE_LIMIT_PER_MINUTE ?? '10', 10);

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: NO_STORE });
  }

  const rateKey = `name-search:${clientKeyFromHeaders(await new Headers(request.headers))}`;
  const limited = checkRateLimit(rateKey, RATE_LIMIT_PER_MINUTE, 60_000);
  if (!limited.allowed) {
    return NextResponse.json(
      { error: 'rateLimited', retryAfterSeconds: limited.retryAfterSeconds },
      { status: 429, headers: NO_STORE },
    );
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') ?? '').trim();

  if (q.length < MIN_QUERY_LENGTH) {
    return NextResponse.json(
      { error: 'queryTooShort', minimum: MIN_QUERY_LENGTH },
      { status: 400, headers: NO_STORE },
    );
  }

  if (q.length > 80) {
    return NextResponse.json({ error: 'queryTooLong', maximum: 80 }, { status: 400, headers: NO_STORE });
  }

  const serviceClient = createServiceRoleClient();
  if (!serviceClient) {
    return NextResponse.json({ error: 'serviceUnavailable' }, { status: 503, headers: NO_STORE });
  }

  // Accent-insensitive, case-insensitive search using the normalized name
  // index and ILIKE on the raw display name for fallback matching.
  const searchKey = q.toLowerCase();

  try {
    // Search by normalized name (accent-insensitive) and by display name.
    const { data: candidates, error } = await serviceClient
      .from('student_name_candidates')
      .select(
        `id, display_name, normalized_full_name, programme_family_id,
         academic_level_id, cohort_context, group_context, candidate_status,
         source_row_count, created_at, updated_at`
      )
      .ilike('display_name', `%${q.replace(/'/g, "''")}%`)
      .eq('candidate_status', 'available')
      .order('display_name')
      .limit(MAX_RESULTS);

    if (error) {
      return NextResponse.json({ error: 'queryFailed', message: error.message }, { status: 500, headers: NO_STORE });
    }

    // Also match on normalized name for accent-insensitive search.
    const normalizedQ = searchKey.replace(/\s+/g, ' % ');
    const { data: normalizedMatches, error: normError } = await serviceClient
      .from('student_name_candidates')
      .select(
        `id, display_name, normalized_full_name, programme_family_id,
         academic_level_id, cohort_context, group_context, candidate_status,
         source_row_count`
      )
      .ilike('normalized_full_name', `%${normalizedQ.replace(/'/g, "''")}%`)
      .eq('candidate_status', 'available')
      .order('display_name')
      .limit(MAX_RESULTS);

    if (normError) {
      return NextResponse.json({ error: 'queryFailed', message: normError.message }, { status: 500, headers: NO_STORE });
    }

interface NameCandidateRow {
  id: string;
  display_name: string;
  normalized_name: string | null;
  programme_family_id: string | null;
  academic_level_id: string | null;
  cohort_context: string | null;
  group_context: string | null;
  candidate_status: string;
  source_row_count: number;
}

    // Merge and deduplicate by candidate id.
    const seen = new Set<string>();
    const merged: NameCandidateRow[] = [];
    for (const c of [...(candidates ?? []), ...(normalizedMatches ?? [])]) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      merged.push({
        id: c.id,
        display_name: c.display_name,
        normalized_name: c.normalized_full_name,
        programme_family_id: c.programme_family_id,
        academic_level_id: c.academic_level_id,
        cohort_context: c.cohort_context,
        group_context: c.group_context,
        candidate_status: c.candidate_status,
        source_row_count: c.source_row_count,
      });
    }

    // Sort: exact prefix matches first, then by display name.
    merged.sort((a, b) => {
      const aStarts = a.display_name.toLowerCase().startsWith(searchKey) ? 0 : 1;
      const bStarts = b.display_name.toLowerCase().startsWith(searchKey) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return a.display_name.localeCompare(b.display_name);
    });

    return NextResponse.json(
      { query: q, candidates: merged.slice(0, MAX_RESULTS), count: merged.length },
      { headers: NO_STORE },
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: 'queryFailed', message },
      { status: 500, headers: NO_STORE },
    );
  }
}
