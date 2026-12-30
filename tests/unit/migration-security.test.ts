import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const sql = readFileSync('supabase/migrations/20261230000001_foundation.sql', 'utf8');

const tables = [...sql.matchAll(/^create table public\.([a-z_]+) \(/gm)].map((m) => m[1]);
const rlsTables = new Set(
  [...sql.matchAll(/^alter table public\.([a-z_]+) enable row level security;/gm)].map((m) => m[1]),
);

const restrictedTables = [
  'grade_records',
  'student_name_candidates',
  'student_name_candidate_records',
  'sync_runs',
  'admin_audit_log',
];

describe('Supabase foundation migration security', () => {
  it('enables RLS on every table', () => {
    expect(tables.length).toBeGreaterThanOrEqual(17);
    for (const table of tables) {
      expect(rlsTables.has(table), `RLS missing on ${table}`).toBe(true);
    }
  });

  it('revokes broad grants and keeps restricted tables off anon/authenticated', () => {
    expect(sql).toContain('revoke all on all tables in schema public from anon, authenticated;');
    for (const table of restrictedTables) {
      const grants = sql.match(
        new RegExp(`^grant [^;]*\\bon public\\.${table}\\b[^;]*;`, 'gmi'),
      );
      expect(grants ?? [], `unexpected direct grant on ${table}`).toEqual([]);
      const policies = sql.match(
        new RegExp(`^create policy [^;]*\\bon public\\.${table}\\b[^;]*;`, 'gmi'),
      );
      expect(policies ?? [], `unexpected client policy on ${table}`).toEqual([]);
    }
  });

  it('stores no CIN or matricule columns', () => {
    const bodies = [...sql.matchAll(/^create table public\.[a-z_]+ \(([\s\S]*?)^\);/gm)].map(
      (m) => m[1],
    );
    const columns = bodies.flatMap((body) =>
      body
        .split('\n')
        .map((line) => line.trim().match(/^([a-z_]+)\s/)?.[1])
        .filter((name): name is string => Boolean(name)),
    );
    expect(columns.length).toBeGreaterThan(100);
    expect(columns).not.toContain('cin');
    expect(columns.some((name) => name.includes('matricule'))).toBe(false);
  });

  it('fixes claim status to self_claimed_unverified', () => {
    expect(sql).toMatch(/claim_status text not null default 'self_claimed_unverified'\s+check \(claim_status = 'self_claimed_unverified'\)/);
    expect(sql).toMatch(/create policy claims_insert_own_unverified[\s\S]*?claim_status = 'self_claimed_unverified'/);
  });

  it('creates no academic aggregate or calculation tables', () => {
    expect(tables).not.toContain('averages');
    expect(tables).not.toContain('rankings');
    expect(tables).not.toContain('student_master');
  });
});
