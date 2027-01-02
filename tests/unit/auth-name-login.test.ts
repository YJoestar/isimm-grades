import { describe, expect, it } from 'vitest';
import {
  escapeIlikePattern,
  getNameSearchConfig,
  isValidUuid,
  normalizeNameForSearch,
  readCandidateId,
  readLoginName,
  searchTokensFromQuery,
} from '@/lib/auth/name-login';

function form(name: string): FormData {
  const data = new FormData();
  data.set('name', name);
  return data;
}

describe('name-only login input', () => {
  it('trims the selected name', () => {
    expect(readLoginName(form('  Student Name  '))).toBe('Student Name');
  });

  it('rejects empty and oversized input', () => {
    expect(readLoginName(form('  '))).toBeNull();
    expect(readLoginName(form('x'.repeat(121)))).toBeNull();
  });

  it('escapes wildcard characters so a name cannot broaden the lookup', () => {
    expect(escapeIlikePattern('A_%\\B')).toBe('A\\_\\%\\\\B');
  });

  it('normalizes names like the Python ingestion normalizer', () => {
    const cases: Array<[string, string]> = [
      ["  Élodie   L’Étudiant ", "elodie l'etudiant"],
      ['Jean\u00a0-Luc\u2013MÄrtin', 'jean -luc-martin'],
      ['BEN ALI\tSonia', 'ben ali sonia'],
      ['STRASSE ß ﬃ', 'strasse ss ffi'],
      ["Café—Noir−Test\u2032X", "cafe-noir-test'x"],
      ['  \u2028  ALA \u202f BÉNÉ  ', 'ala bene'],
      ['İPEK', 'ipek'],
      ['ΣΟΦΙΑ Σ', 'σοφια σ'],
      ['BEN\u2010ALI', 'ben\u2010ali'],
      ['Ben\u001cAli\u0085Test', 'ben ali test'],
      ['\ufeffBen Ali', '\ufeffben ali'],
    ];
    for (const [input, expected] of cases) {
      expect(normalizeNameForSearch(input)).toBe(expected);
    }
  });

  it('validates candidate ids as 8-4-4-4-12 hex PostgreSQL UUIDs', () => {
    const data = new FormData();
    data.set('candidateId', ' 550e8400-e29b-41d4-a716-446655440000 ');
    expect(readCandidateId(data)).toBe('550e8400-e29b-41d4-a716-446655440000');
    expect(isValidUuid('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
    // Imported candidate IDs may be MD5/hash-derived without RFC 4122
    // version/variant nibbles; PostgreSQL accepts them as uuid.
    expect(isValidUuid('51863813-bc9a-34d8-5257-77356103b0bc')).toBe(true);
    expect(isValidUuid('not-a-uuid')).toBe(false);
    expect(isValidUuid('550e8400-e29b-41d4-a716-44665544000g')).toBe(false);
    expect(isValidUuid('550e8400e29b41d4a716446655440000')).toBe(false);
    expect(isValidUuid('')).toBe(false);
    data.set('candidateId', 'not-a-uuid');
    expect(readCandidateId(data)).toBeNull();
  });

  it('splits normalized search text into safe bounded tokens', () => {
    expect(searchTokensFromQuery(normalizeNameForSearch("L'Etudiant"))).toEqual(['l', 'etudiant']);
    expect(searchTokensFromQuery(normalizeNameForSearch('L’Étudiant'))).toEqual(['l', 'etudiant']);
    expect(searchTokensFromQuery('a,b.(c)%_*')).toEqual(['a', 'b', 'c']);
    expect(searchTokensFromQuery('a b c d e f g h i j', 8)).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    expect(searchTokensFromQuery('   ---   ')).toEqual([]);
  });

  it('reads name-search config with defaults and clamps', () => {
    expect(getNameSearchConfig({})).toEqual({
      minLength: 3,
      maxLength: 80,
      maxResults: 15,
      rateLimitPerMinute: 10,
    });
    expect(getNameSearchConfig({
      NAME_SEARCH_MIN_CHARS: '1',
      NAME_SEARCH_MAX_RESULTS: '999',
      NAME_SEARCH_RATE_LIMIT_PER_MINUTE: '0',
    })).toEqual({
      minLength: 3,
      maxLength: 80,
      maxResults: 15,
      rateLimitPerMinute: 1,
    });
    expect(getNameSearchConfig({
      NAME_SEARCH_MIN_CHARS: '5',
      NAME_SEARCH_MAX_RESULTS: '7',
      NAME_SEARCH_RATE_LIMIT_PER_MINUTE: '12',
    })).toEqual({
      minLength: 5,
      maxLength: 80,
      maxResults: 7,
      rateLimitPerMinute: 12,
    });
  });
});
