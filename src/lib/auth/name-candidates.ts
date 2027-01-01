import type { SupabaseClient } from '@supabase/supabase-js';
import {
  escapeIlikePattern,
  normalizeNameForSearch,
  searchTokensFromQuery,
  toNameCandidateDto,
  toSelectedCandidateContext,
  type NameCandidateDto,
  type NameSearchConfig,
  type SelectedCandidateContext,
} from './name-login';

interface RawCandidateRow {
  id: string;
  display_name: string;
  programme_family_id: string | null;
  academic_level_id: string | null;
  cohort_context: string | null;
  group_context: string | null;
}

export type CandidateSearchResult =
  | { ok: true; candidates: NameCandidateDto[] }
  | { ok: false; reason: 'queryFailed' };

export async function searchNameCandidates(
  db: SupabaseClient,
  query: string,
  config: NameSearchConfig,
): Promise<CandidateSearchResult> {
  const normalized = normalizeNameForSearch(query);
  const tokens = searchTokensFromQuery(normalized);
  if (tokens.length === 0) return { ok: true, candidates: [] };

  let builder = db
    .from('student_name_candidates')
    .select('id, display_name, programme_family_id, academic_level_id, cohort_context, group_context')
    .eq('candidate_status', 'available');

  for (const token of tokens) {
    builder = builder.ilike('normalized_full_name', `%${escapeIlikePattern(token)}%`);
  }

  const { data, error } = await builder
    .order('display_name', { ascending: true })
    .order('id', { ascending: true })
    .limit(config.maxResults);

  if (error || !data) return { ok: false, reason: 'queryFailed' };

  const rows = (data as RawCandidateRow[]).filter((row) => typeof row?.id === 'string');
  return { ok: true, candidates: await attachContextLabels(db, rows) };
}

export type FindCandidateByIdResult =
  | { ok: true; candidate: NameCandidateDto | null }
  | { ok: false; reason: 'queryFailed' };

export async function findAvailableCandidateById(
  db: SupabaseClient,
  candidateId: string,
): Promise<FindCandidateByIdResult> {
  const { data, error } = await db
    .from('student_name_candidates')
    .select('id, display_name, programme_family_id, academic_level_id, cohort_context, group_context')
    .eq('id', candidateId)
    .eq('candidate_status', 'available')
    .maybeSingle();

  if (error) return { ok: false, reason: 'queryFailed' };
  if (!data) return { ok: true, candidate: null };
  const [candidate] = await attachContextLabels(db, [data as RawCandidateRow]);
  return { ok: true, candidate: candidate ?? null };
}

async function attachContextLabels(
  db: SupabaseClient,
  rows: RawCandidateRow[],
): Promise<NameCandidateDto[]> {
  if (rows.length === 0) return [];

  const levelIds = [...new Set(rows.map((r) => r.academic_level_id).filter((id): id is string => Boolean(id)))];
  const programmeIds = [...new Set(rows.map((r) => r.programme_family_id).filter((id): id is string => Boolean(id)))];

  const programmeLabels = new Map<string, { en: string; fr: string }>();
  const levelLabels = new Map<string, string>();

  const tasks: Array<PromiseLike<void>> = [];

  if (programmeIds.length > 0) {
    tasks.push(
      Promise.resolve(
        db.from('programme_families').select('id, label_en, label_fr').in('id', programmeIds),
      ).then(({ data }) => {
        for (const row of (data ?? []) as Array<{ id: string; label_en: string; label_fr: string }>) {
          programmeLabels.set(row.id, { en: row.label_en, fr: row.label_fr });
        }
      }),
    );
  }

  if (levelIds.length > 0) {
    tasks.push(
      Promise.resolve(
        db.from('academic_levels').select('id, raw_label').in('id', levelIds),
      ).then(({ data }) => {
        for (const row of (data ?? []) as Array<{ id: string; raw_label: string }>) {
          levelLabels.set(row.id, row.raw_label);
        }
      }),
    );
  }

  await Promise.all(tasks);

  return rows.map((row) => {
    const programme = row.programme_family_id ? programmeLabels.get(row.programme_family_id) : undefined;
    return toNameCandidateDto({
      id: row.id,
      display_name: row.display_name,
      programme_family_id: row.programme_family_id,
      cohort_context: row.cohort_context,
      group_context: row.group_context,
      level_label: row.academic_level_id ? levelLabels.get(row.academic_level_id) ?? null : null,
      programme_label_en: programme?.en ?? null,
      programme_label_fr: programme?.fr ?? null,
    });
  });
}

export async function getMySelectedCandidate(
  userClient: SupabaseClient,
): Promise<{ ok: true; selection: SelectedCandidateContext | null } | { ok: false }> {
  const { data, error } = await userClient.rpc('get_my_selected_candidate');
  if (error || !Array.isArray(data)) return { ok: false };
  if (data.length === 0) return { ok: true, selection: null };
  const selection = toSelectedCandidateContext(data[0]);
  return selection ? { ok: true, selection } : { ok: false };
}
