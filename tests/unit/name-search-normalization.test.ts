import { describe, expect, it } from 'vitest';
import { getNameSearchConfig, normalizeNameForSearch, searchTokensFromQuery } from '@/lib/auth/name-login';

describe('name search normalization', () => {
  it('normalizes case, accents, apostrophes and whitespace', () => {
    expect(normalizeNameForSearch("  Élève  D\u2019 TEST  ")).toBe("eleve d' test");
  });

  it('produces safe tokens for ilike matching', () => {
    expect(searchTokensFromQuery(normalizeNameForSearch("L'Etudiant Test"))).toEqual(['l', 'etudiant', 'test']);
  });

  it('drops punctuation-only fragments', () => {
    expect(searchTokensFromQuery(normalizeNameForSearch('---'))).toEqual([]);
  });

  it('enforces bounded search config defaults', () => {
    const config = getNameSearchConfig({});
    expect(config.minLength).toBeGreaterThanOrEqual(3);
    expect(config.maxResults).toBeLessThanOrEqual(15);
    expect(config.rateLimitPerMinute).toBeLessThanOrEqual(30);
  });
});
