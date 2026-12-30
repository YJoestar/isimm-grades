import { describe, expect, it } from 'vitest';
import { syntheticDocuments } from '@/data/archive';
import { filterDocuments, normalizeSearch } from '@/lib/archive/search';

describe('synthetic archive data fidelity', () => {
  it('covers all four programme families', () => {
    const families = new Set(syntheticDocuments.map((d) => d.programmeFamily.value));
    expect([...families].filter(Boolean).sort()).toEqual([
      'engineering',
      'licence',
      'master',
      'preparatory',
    ]);
  });

  it('does not serialize matricule or CIN fields', () => {
    for (const doc of syntheticDocuments) {
      expect(JSON.stringify(doc)).not.toMatch(/matricule|cin|TEST000/i);
    }
  });

  it('preserves distinct raw notations without coercion', () => {
    const doc = syntheticDocuments[0];
    expect(doc.rows.map((r) => r.gradeRaw)).toEqual(['12,50', 'ABS', '0', '', '-']);
    expect(doc.rows.map((r) => r.gradeKind)).toEqual([
      'numeric',
      'absence',
      'numeric',
      'blank',
      'dash',
    ]);
  });

  it('does not fabricate dates or live source links', () => {
    for (const doc of syntheticDocuments) {
      expect(doc.lastIndexedAt).toBeNull();
      expect(doc.sourceUrl).toBeNull();
      expect(doc.synthetic).toBe(true);
    }
  });
});

describe('archive search', () => {
  it('normalizes French accents and case', () => {
    expect(normalizeSearch('SYNTHETIC_Algèbre 3')).toContain('algebre');
    const results = filterDocuments(syntheticDocuments, {
      q: 'reseaux',
      programme: 'all',
      level: '',
      status: 'all',
    });
    expect(results.map((d) => d.id)).toContain('synthetic-doc-003');
  });

  it('combines programme, level and status filters', () => {
    const results = filterDocuments(syntheticDocuments, {
      q: '',
      programme: 'preparatory',
      level: 'SYNTHETIC_CPI2',
      status: 'active',
    });
    expect(results.map((d) => d.id)).toEqual(['synthetic-doc-001']);
  });

  it('supports multiple query tokens', () => {
    const results = filterDocuments(syntheticDocuments, {
      q: 'preparatoire algebre',
      programme: 'all',
      level: '',
      status: 'all',
    });
    expect(results.map((d) => d.id)).toEqual(['synthetic-doc-001']);
  });
});
