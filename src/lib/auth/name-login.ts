export const DEFAULT_NAME_SEARCH_MIN_CHARS = 3;
export const NAME_SEARCH_MAX_QUERY_LENGTH = 80;

// PostgreSQL's uuid type accepts any 128-bit value formatted as 8-4-4-4-12 hex.
// Imported candidate IDs can be MD5/hash-derived (no RFC 4122 version/variant
// nibble), so do not restrict to v1-v5/[89ab] or real candidates are rejected.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Matches Python str.isspace() characters (after NFKC, NBSP/narrow NBSP already
// normalize to ASCII space). Splitting on runs and joining non-empty pieces
// reproduces both Python str.strip() and " ".join(text.split()).
const PYTHON_WHITESPACE_SPLIT = /[\t\n\v\f\r \u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\u001c-\u001f]+/u;

/**
 * Python strip_accents drops characters with unicodedata.combining(c) != 0,
 * NOT every Unicode mark (spacing vowel signs and ccc=0 marks are preserved).
 * Canonical combining classes are frozen by Unicode; U+0345 has ccc=240 (the
 * maximum), so a non-starter ch (other than U+0345 itself) always reorders
 * before U+0345 in NFD, whereas starters (ccc=0) never cross it.
 */
function hasNonZeroCombiningClass(char: string): boolean {
  if (char === '\u0345') return true;
  const pair = '\u0345' + char;
  return pair.normalize('NFD') !== pair;
}

function stripCombiningLikePython(text: string): string {
  let out = '';
  for (const ch of text.normalize('NFD')) {
    if (!hasNonZeroCombiningClass(ch)) out += ch;
  }
  return out;
}

export function readLoginName(formData: Pick<FormData, 'get'>): string | null {
  const name = String(formData.get('name') ?? '').trim();
  return name.length > 0 && name.length <= 120 ? name : null;
}

export function readCandidateId(formData: Pick<FormData, 'get'>): string | null {
  const raw = formData.get('candidateId');
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  return isValidUuid(value) ? value : null;
}

export function isValidUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function escapeIlikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

/**
 * Mirrors src/ingestion/normalizer.py `normalize_for_search`:
 * NFKC -> trim & collapse Python whitespace -> casefold -> normalize apostrophes
 * and dash variants -> NFD strip combining accents.
 * Does not strip spaces around hyphens/apostrophes (Python does not either).
 */
export function normalizeNameForSearch(name: string): string {
  let text = name.normalize('NFKC');
  text = text.split(PYTHON_WHITESPACE_SPLIT).filter(Boolean).join(' ');
  // Casefold equivalents used by Unicode names beyond JS lowercasing.
  text = text.toLowerCase().replace(/ß/g, 'ss').replace(/ς/g, 'σ');
  text = text
    .replace(/\u2019/g, "'")
    .replace(/\u2018/g, "'")
    .replace(/\u2032/g, "'")
    .replace(/\u2013/g, '-')
    .replace(/\u2014/g, '-')
    .replace(/\u2212/g, '-');
  return stripCombiningLikePython(text);
}

/**
 * Splits a normalized query into alphanumeric search tokens so apostrophe or
 * hyphen spacing differences (e.g. "L'Etudiant" vs "L Etudiant") do not break
 * matching. Tokens contain ONLY Unicode letters and digits, which also makes
 * PostgREST filter grammar metacharacters impossible by construction.
 */
export function searchTokensFromQuery(normalizedQuery: string, maxTokens = 8): string[] {
  return normalizedQuery
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length > 0)
    .slice(0, maxTokens);
}

export interface NameSearchConfig {
  minLength: number;
  maxLength: number;
  maxResults: number;
  rateLimitPerMinute: number;
}

export function getNameSearchConfig(
  env: Record<string, string | undefined> = process.env,
): NameSearchConfig {
  const minRaw = Number.parseInt(env.NAME_SEARCH_MIN_CHARS ?? '', 10);
  const maxResultsRaw = Number.parseInt(env.NAME_SEARCH_MAX_RESULTS ?? '', 10);
  const rateRaw = Number.parseInt(env.NAME_SEARCH_RATE_LIMIT_PER_MINUTE ?? '', 10);
  return {
    minLength: Number.isFinite(minRaw) ? Math.min(20, Math.max(3, minRaw)) : DEFAULT_NAME_SEARCH_MIN_CHARS,
    maxLength: NAME_SEARCH_MAX_QUERY_LENGTH,
    maxResults: Number.isFinite(maxResultsRaw) ? Math.min(15, Math.max(1, maxResultsRaw)) : 15,
    rateLimitPerMinute: Number.isFinite(rateRaw) ? Math.min(30, Math.max(1, rateRaw)) : 10,
  };
}

/** Allowlisted browser-facing candidate suggestion. Never contains marks, CIN, matricule or normalized_full_name. */
export interface NameCandidateDto {
  id: string;
  displayName: string;
  programmeFamilyId: string | null;
  programmeLabelEn: string | null;
  programmeLabelFr: string | null;
  levelLabel: string | null;
  cohortContext: string | null;
  groupContext: string | null;
}

export interface CandidateContextRow {
  id: string;
  display_name: string;
  programme_family_id: string | null;
  cohort_context: string | null;
  group_context: string | null;
  level_label?: string | null;
  programme_label_en?: string | null;
  programme_label_fr?: string | null;
}

export function toNameCandidateDto(row: CandidateContextRow): NameCandidateDto {
  return {
    id: row.id,
    displayName: row.display_name,
    programmeFamilyId: row.programme_family_id,
    programmeLabelEn: row.programme_label_en ?? null,
    programmeLabelFr: row.programme_label_fr ?? null,
    levelLabel: row.level_label ?? null,
    cohortContext: row.cohort_context,
    groupContext: row.group_context,
  };
}

export interface SelectedCandidateContext {
  candidateId: string;
  displayName: string;
  programmeFamilyId: string | null;
  levelLabel: string | null;
  cohortContext: string | null;
  groupContext: string | null;
  claimStatus: 'self_claimed_unverified';
  selectedAt: string;
}

export function toSelectedCandidateContext(row: {
  candidate_id: string;
  display_name: string;
  programme_family_id: string | null;
  level_label: string | null;
  cohort_context: string | null;
  group_context: string | null;
  claim_status: string;
  selected_at: string;
}): SelectedCandidateContext | null {
  if (row.claim_status !== 'self_claimed_unverified') return null;
  return {
    candidateId: row.candidate_id,
    displayName: row.display_name,
    programmeFamilyId: row.programme_family_id,
    levelLabel: row.level_label,
    cohortContext: row.cohort_context,
    groupContext: row.group_context,
    claimStatus: 'self_claimed_unverified',
    selectedAt: row.selected_at,
  };
}
