import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const migrationsDir = 'supabase/migrations';
const sqlFiles = readdirSync(migrationsDir)
  .filter((name) => name.endsWith('.sql'))
  .sort();
const migrations = sqlFiles.map((name) => ({
  name,
  sql: readFileSync(path.join(migrationsDir, name), 'utf8'),
}));

function stripLineComments(sql: string): string {
  return sql
    .split(/\r?\n/)
    .map((line) => line.replace(/--.*$/, ''))
    .join('\n');
}

function splitStatements(sql: string): string[] {
  const out: string[] = [];
  let current = '';
  let inDollar = false;
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    const next2 = sql.slice(i, i + 2);
    if (next2 === '$$') {
      inDollar = !inDollar;
      current += next2;
      i += 1;
      continue;
    }
    if (ch === ';' && !inDollar) {
      const trimmed = current.trim();
      if (trimmed) out.push(trimmed);
      current = '';
      continue;
    }
    current += ch;
  }
  const trimmed = current.trim();
  if (trimmed) out.push(trimmed);
  return out;
}

type GrantState = {
  table: boolean;
  columns: Set<string>;
};

type State = {
  tables: Set<string>;
  rls: Set<string>;
  grants: Map<string, Map<string, GrantState>>; // role -> table -> grant
  policies: Map<string, { table: string; cmd: string; roles: string[]; sql: string }>;
};

function ensureGrant(state: State, role: string, table: string): GrantState {
  let byTable = state.grants.get(role);
  if (!byTable) {
    byTable = new Map();
    state.grants.set(role, byTable);
  }
  let g = byTable.get(table);
  if (!g) {
    g = { table: false, columns: new Set() };
    byTable.set(table, g);
  }
  return g;
}

function revokeAllTableGrants(state: State, table: string, roles: string[]) {
  for (const role of roles) {
    const byTable = state.grants.get(role);
    if (!byTable) continue;
    byTable.delete(table);
  }
}

function applyGrant(statement: string, state: State) {
  const m = statement.match(/^grant\s+(.+?)\s+on\s+(?:table\s+)?public\.([a-z_]+)\s+to\s+(.+)$/is);
  if (!m) return;
  const privilegeExpr = m[1].trim();
  const table = m[2];
  const roles = m[3].split(',').map((r) => r.trim().toLowerCase()).filter(Boolean);
  // privilegeExpr can be: select | select, insert, update | select (col1, col2), insert (col) ...
  // Split top-level segments by commas not inside parens.
  const segments: string[] = [];
  let buf = '';
  let depth = 0;
  for (const ch of privilegeExpr) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === ',' && depth === 0) {
      segments.push(buf.trim());
      buf = '';
    } else {
      buf += ch;
    }
  }
  if (buf.trim()) segments.push(buf.trim());

  for (const seg of segments) {
    const colMatch = seg.match(/^([a-z ]+)\(([^)]+)\)$/i);
    if (colMatch) {
      const priv = colMatch[1].trim().toLowerCase();
      const cols = colMatch[2].split(',').map((c) => c.trim().toLowerCase()).filter(Boolean);
      for (const role of roles) {
        const g = ensureGrant(state, role, table);
        for (const col of cols) g.columns.add(`${priv}:${col}`);
      }
    } else {
      // table-level privileges like select, insert, update, delete, all
      const privs = seg.split(/\s*,\s*/).map((p) => p.trim().toLowerCase()).filter(Boolean);
      for (const role of roles) {
        const g = ensureGrant(state, role, table);
        for (const priv of privs) {
          if (priv === 'all' || priv === 'all privileges') {
            g.table = true;
            g.columns.add('all:*');
          } else {
            g.table = true;
            g.columns.add(`table:${priv}`);
          }
        }
      }
    }
  }
}

function applyStatement(statement: string, state: State) {
  const stmt = statement.trim();
  const lower = stmt.toLowerCase();

  const createTable = lower.match(/^create table\s+public\.([a-z_]+)\s*\(/i);
  if (createTable) state.tables.add(createTable[1]);

  const alterRls = lower.match(/^alter table\s+public\.([a-z_]+)\s+enable row level security$/i);
  if (alterRls) state.rls.add(alterRls[1]);

  if (/^revoke\s+all\s+on\s+all\s+tables\s+in\s+schema\s+public\s+from\s+anon,\s*authenticated$/i.test(stmt)) {
    for (const role of ['anon', 'authenticated']) state.grants.set(role, new Map());
    return;
  }

  const revokeTable = stmt.match(/^revoke\s+all\s+on\s+(?:table\s+)?public\.([a-z_]+)\s+from\s+(.+)$/i);
  if (revokeTable) {
    const roles = revokeTable[2].split(',').map((r) => r.trim().toLowerCase()).filter(Boolean);
    revokeAllTableGrants(state, revokeTable[1], roles);
    return;
  }

  if (/^grant\s+/i.test(stmt) && /\son\s+(?:table\s+)?public\./i.test(stmt)) {
    applyGrant(stmt, state);
    return;
  }

  const createPolicy = stmt.match(/^create policy\s+"?([a-z_]+)"?\s+on\s+public\.([a-z_]+)\s+([\s\S]+)$/i);
  if (createPolicy) {
    const name = createPolicy[1];
    const table = createPolicy[2];
    const rest = createPolicy[3];
    const toMatch = rest.match(/\bto\s+([a-z_,\s]+?)(?=\busing\b|\bwith check\b|$)/i);
    const roles = toMatch ? toMatch[1].split(',').map((r) => r.trim().toLowerCase()).filter(Boolean) : [];
    const cmdMatch = stmt.match(/\bfor\s+(select|insert|update|delete|all)\b/i);
    state.policies.set(`${table}:${name}`, {
      table,
      cmd: (cmdMatch?.[1] ?? 'all').toLowerCase(),
      roles,
      sql: stmt,
    });
    return;
  }

  const dropPolicy = stmt.match(/^drop policy if exists\s+"?([a-z_]+)"?\s+on\s+public\.([a-z_]+)$/i);
  if (dropPolicy) {
    state.policies.delete(`${dropPolicy[2]}:${dropPolicy[1]}`);
  }
}

function buildState(): State {
  const state: State = { tables: new Set(), rls: new Set(), grants: new Map(), policies: new Map() };
  for (const migration of migrations) {
    for (const statement of splitStatements(stripLineComments(migration.sql))) {
      applyStatement(statement, state);
    }
  }
  return state;
}

function hasAnyGrant(state: State, role: string, table: string): boolean {
  const g = state.grants.get(role)?.get(table);
  if (!g) return false;
  return g.table || g.columns.size > 0;
}

describe('Supabase migration security (cumulative)', () => {
  const state = buildState();

  it('reads the expected migrations in order', () => {
    expect(sqlFiles).toEqual([
      '20261230000001_foundation.sql',
      '20261230000002_import_tracking.sql',
      '20261231195115_name_only_session_claims_grants.sql',
      '20270102000000_profile_analytics_rpc.sql',
    ]);
  });

  it('enables RLS on every table', () => {
    expect(state.tables.size).toBeGreaterThanOrEqual(19);
    for (const table of state.tables) {
      expect(state.rls.has(table), `RLS missing on ${table}`).toBe(true);
    }
  });

  it('keeps restricted tables off anon/authenticated with no client policies', () => {
    const restrictedTables = [
      'documents',
      'document_versions',
      'document_metadata',
      'document_events',
      'grade_records',
      'student_name_candidates',
      'student_name_candidate_records',
      'sync_runs',
      'admin_audit_log',
      'import_batches',
      'import_file_records',
    ];
    for (const table of restrictedTables) {
      expect(hasAnyGrant(state, 'anon', table), `anon grant on ${table}`).toBe(false);
      expect(hasAnyGrant(state, 'authenticated', table), `authenticated grant on ${table}`).toBe(false);
      const policies = [...state.policies.values()].filter((p) => p.table === table);
      expect(policies, `unexpected client policy on ${table}`).toEqual([]);
    }
  });

  it('grants only the intended safe tables to client roles', () => {
    const expectedAnon = new Set(['programme_families', 'academic_levels']);
    const expectedAuthenticated = new Set([
      'programme_families',
      'academic_levels',
      'profiles',
      'profile_name_claims',
      'notifications',
      'notification_preferences',
      'push_subscriptions',
      'issue_reports',
    ]);
    for (const table of state.tables) {
      expect(hasAnyGrant(state, 'anon', table)).toBe(expectedAnon.has(table));
      expect(hasAnyGrant(state, 'authenticated', table)).toBe(expectedAuthenticated.has(table));
    }

    // profile_name_claims: authenticated may SELECT only (no insert/update/delete).
    const claimGrant = state.grants.get('authenticated')?.get('profile_name_claims');
    expect(claimGrant).toBeTruthy();
    expect(claimGrant?.columns.has('select:id')).toBe(true);
    expect([... (claimGrant?.columns ?? new Set())].some((c) => c.startsWith('insert:') || c.startsWith('update:') || c.startsWith('delete:') || c.startsWith('table:insert') || c.startsWith('table:update') || c.startsWith('table:delete'))).toBe(false);
  });

  it('defines every policy with explicit roles and a check/using clause', () => {
    expect(state.policies.size).toBeGreaterThan(0);
    for (const policy of state.policies.values()) {
      expect(policy.roles.length, `policy ${policy.table} roles`).toBeGreaterThan(0);
      expect(/\b(using|with check)\b/i.test(policy.sql), `policy ${policy.table} missing using/with check`).toBe(true);
    }
  });

  it('removes direct claim-write policies and keeps only select_own', () => {
    const names = [...state.policies.keys()].filter((k) => k.startsWith('profile_name_claims:'));
    expect(names.sort()).toEqual(['profile_name_claims:claims_select_own']);
  });

  it('enforces one-active-selection-per-user atomically without first-wins uniqueness', () => {
    const allSql = migrations.map((m) => m.sql).join('\n');
    expect(allSql).toMatch(/create unique index if not exists profile_name_claims_active_user_candidate_idx\s+on public\.profile_name_claims \(user_id, candidate_id\)\s+where revoked_at is null/i);
    expect(allSql).not.toMatch(/unique\s*\(\s*candidate_id\s*\)/i);
    expect(allSql).not.toMatch(/create unique index[^;]*\(\s*candidate_id\s*\)[^;]*where revoked_at is null/i);
    // no unique(user_id) alone active index
    expect(allSql).not.toMatch(/create unique index[^;]*profile_name_claims[^;]*\(\s*user_id\s*\)\s*where revoked_at is null/i);
  });

  it('defines claim RPCs as SECURITY DEFINER, service-side identity only', () => {
    const m3 = migrations.find((m) => m.name.includes('name_only_session_claims_grants'))?.sql ?? '';
    for (const fn of ['select_name_candidate', 'clear_name_candidate_selection', 'get_my_selected_candidate']) {
      expect(m3).toMatch(new RegExp(`create or replace function public\\.${fn}[\\s\\S]*?security definer`, 'i'));
      expect(m3).toMatch(new RegExp(`create or replace function public\\.${fn}[\\s\\S]*?set search_path = ''`, 'i'));
      expect(m3).toMatch(new RegExp(`revoke all on function public\\.${fn}\\([^)]*\\) from public, anon;`, 'i'));
      expect(m3).toMatch(new RegExp(`grant execute on function public\\.${fn}\\([^)]*\\) to authenticated;`, 'i'));
    }
    expect(m3).toMatch(/create or replace function public\.select_name_candidate\(p_candidate_id uuid\)/i);
    expect(m3).not.toMatch(/select_name_candidate\([^\)]*user_id/i);
    expect(m3).not.toMatch(/clear_name_candidate_selection\([^\)]*user_id/i);
    expect(m3).not.toMatch(/get_my_selected_candidate\([^\)]*user_id/i);
    expect(m3).toMatch(/v_uid uuid := \(select auth.uid\(\)\);/);
    expect(m3).toMatch(/'self_claimed_unverified'/);
  });

  it('stores no CIN/matricule identity columns and no academic aggregate tables', () => {
    const allSql = migrations.map((m) => m.sql).join('\n');
    const bodies = [...allSql.matchAll(/create table public\.[a-z_]+ \(([\s\S]*?)\);/gmi)].map((m) => m[1]);
    const columns = bodies.flatMap((body) =>
      body
        .split('\n')
        .map((line) => line.trim().match(/^([a-z_]+)\s/)?.[1])
        .filter((name): name is string => Boolean(name)),
    );
    expect(columns).not.toContain('cin');
    expect(columns.some((name) => name.includes('matricule'))).toBe(false);
    expect(state.tables.has('averages')).toBe(false);
    expect(state.tables.has('rankings')).toBe(false);
    expect(state.tables.has('student_master')).toBe(false);
  });
});
