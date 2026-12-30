import { describe, expect, it } from 'vitest';
import { dictionaries, type Dictionary } from '@/lib/i18n/dictionaries';

function collectLeaves(value: unknown, path = ''): Record<string, string> {
  if (typeof value === 'string') return { [path]: value };
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
        Object.entries(collectLeaves(child, path ? `${path}.${key}` : key)),
      ),
    );
  }
  throw new Error(`Unexpected dictionary value at ${path}`);
}

describe('EN/FR dictionaries', () => {
  const enLeaves = collectLeaves(dictionaries.en);
  const frLeaves = collectLeaves(dictionaries.fr as Dictionary);

  it('has matching keys in both locales', () => {
    expect(Object.keys(frLeaves).sort()).toEqual(Object.keys(enLeaves).sort());
  });

  it('has no empty strings', () => {
    for (const [key, value] of Object.entries(enLeaves)) {
      expect(value.trim().length, `en:${key}`).toBeGreaterThan(0);
    }
    for (const [key, value] of Object.entries(frLeaves)) {
      expect(value.trim().length, `fr:${key}`).toBeGreaterThan(0);
    }
  });

  it('avoids banned marketing filler', () => {
    const banned = /seamless|revolutionary|next-gen|elevate|unleash|delve|pivotal/i;
    for (const value of [...Object.values(enLeaves), ...Object.values(frLeaves)]) {
      expect(value).not.toMatch(banned);
    }
  });
});
