import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { persistImport } from '../src/lib/ingestion/persist-import.ts';

function loadEnvLocal() {
  const p = resolve(process.cwd(), '.env.local');
  const raw = readFileSync(p, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let val = m[2];
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[m[1]] === undefined) process.env[m[1]] = val;
  }
}

loadEnvLocal();

const archiveRoot = process.env.LOCAL_ARCHIVE_ROOT || 'D:\\ISIMM notes\\Notes(for testing)\\Notes';
const python = process.env.PYTHON_BIN || 'D:\\msys\\ucrt64\\bin\\python.exe';
const cliPath = resolve(process.cwd(), 'src/ingestion/cli.py');

const env = {
  ...process.env,
  LOCAL_ARCHIVE_ROOT: archiveRoot,
  IMPORT_MODE: 'full',
  DRY_RUN: 'false',
  INGESTION_ENVIRONMENT: 'local',
  PYTHONUTF8: '1',
  PYTHONIOENCODING: 'utf-8',
};

const res = spawnSync(python, [cliPath], { env, encoding: 'buffer', maxBuffer: 50 * 1024 * 1024 });
if (res.status !== 0) {
  console.error('Python failed:', res.status, res.stderr?.toString('utf8'));
  process.exit(1);
}
let stdout = res.stdout;
// Strip UTF-16 BOM if present
if (stdout.length >= 2 && stdout[0] === 0xff && stdout[1] === 0xfe) {
  stdout = Buffer.from(stdout.toString('utf16le').replace(/^\uFEFF/, ''), 'utf8');
}
const text = stdout.toString('utf8').trim();
const result = JSON.parse(text);
if (result.error) {
  console.error('Pipeline error:', result.error);
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error('Missing Supabase env vars');
  process.exit(1);
}
const curlFetch: typeof fetch = async (input, init = {}) => {
  const headers = new Headers(init.headers);
  const args = ['-k', '-sS', '-X', init.method ?? 'GET'];
  for (const [name, value] of headers) args.push('-H', `${name}: ${value}`);
  if (init.body) args.push('--data-binary', '@-');
  args.push('-w', '\n%{http_code}', String(input));
  const response = spawnSync('curl.exe', args, {
    input: typeof init.body === 'string' ? init.body : undefined,
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024,
  });
  if (response.status !== 0) throw new Error(response.stderr || `curl failed: ${response.status}`);
  const match = response.stdout.match(/\n(\d{3})$/);
  if (!match) throw new Error('curl did not return an HTTP status');
  const status = Number(match[1]);
  const body = response.stdout.slice(0, match.index);
  return new Response([204, 205, 304].includes(status) ? null : body, { status });
};
const db = createClient(url, key, { auth: { persistSession: false }, global: { fetch: curlFetch } });

const persistResult = await persistImport(result, db);
console.log(JSON.stringify({ pipeline: result.safe_summary, persist: persistResult }, null, 2));
if (persistResult.errors.length) {
  console.error('Persist errors:', persistResult.errors);
  process.exit(1);
}
