import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (match) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
}
const manifest = JSON.parse(readFileSync('artifacts/drive-manifest.json', 'utf8')) as {
  items: Array<{ file_id: string; name: string; folder_path: string; web_view_link: string }>;
};
const curlFetch: typeof fetch = async (input, init = {}) => {
  const headers = new Headers(init.headers);
  const args = ['-k', '-sS', '-X', init.method ?? 'GET'];
  for (const [name, value] of headers) args.push('-H', `${name}: ${value}`);
  if (init.body) args.push('--data-binary', '@-');
  args.push('-w', '\n%{http_code}', String(input));
  const result = spawnSync('curl.exe', args, {
    input: typeof init.body === 'string' ? init.body : undefined,
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024,
  });
  if (result.status !== 0) throw new Error(result.stderr || `curl failed: ${result.status}`);
  const statusMatch = result.stdout.match(/\n(\d{3})$/);
  if (!statusMatch) throw new Error('curl did not return an HTTP status');
  const status = Number(statusMatch[1]);
  const body = result.stdout.slice(0, statusMatch.index);
  return new Response([204, 205, 304].includes(status) ? null : body, { status });
};
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false },
  global: { fetch: curlFetch },
});

const records: Array<Record<string, unknown> & { id: string; source_folder_path: string; original_name: string; drive_file_id: string | null }> = [];
for (let start = 0; ; start += 1000) {
  const { data, error } = await db.from('documents')
    .select('*')
    .range(start, start + 999);
  if (error) throw new Error(`Read documents: ${error.message}`);
  records.push(...(data ?? []));
  if ((data?.length ?? 0) < 1000) break;
}

const pathKey = (value: string) => {
  const path = value.replace(/\\/g, '/').replace(/^\/+|\/+$/g, '').split('/');
  const parent = path.slice(0, -1).map((part) => part.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase()).join('/');
  const filename = (path.at(-1) ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  return `${parent}/${filename}`;
};
const driveByPath = new Map(manifest.items.map((item) => [pathKey(item.folder_path), item]));
const matches = records.flatMap((record) => {
  if (!record.source_folder_path) return [];
  const source = driveByPath.get(pathKey(record.source_folder_path));
  return source ? [{ record, source }] : [];
});
const matchedIds = new Set(matches.map(({ source }) => source.file_id));
const matchedDatabaseIds = new Set(matches.map(({ record }) => record.id));
const unmatched = records.length - matches.length;
console.log(JSON.stringify({
  databaseDocuments: records.length,
  drivePdfs: manifest.items.length,
  matched: matches.length,
  sourceLinked: records.filter((record) => typeof record.web_view_link === 'string').length,
  withoutIndexedVersion: records.filter((record) => record.current_version_id === null).length,
  unmatchedDatabase: records.filter((record) => !matchedDatabaseIds.has(record.id)).map((record) => record.source_folder_path),
  unmatchedDrivePdfs: manifest.items.filter((item) => !matchedIds.has(item.file_id)).map((item) => item.folder_path),
}));

if (!process.argv.includes('--apply')) process.exit(0);
if (unmatched !== 0) throw new Error('Refusing to update links until every database document has an exact Drive path match.');
const updates = matches.map(({ record, source }) => ({
  ...record,
  id: record.id,
  drive_file_id: source.file_id,
  web_view_link: source.web_view_link,
  can_download: true,
}));
const newDocuments = manifest.items.filter((source) => !matchedIds.has(source.file_id)).map((source) => {
  const now = new Date().toISOString();
  return {
  id: crypto.randomUUID(),
  drive_file_id: source.file_id,
  source_folder_path: source.folder_path,
  original_name: source.name,
  mime_type: 'application/pdf',
  current_version_id: null,
  status: 'active',
  web_view_link: source.web_view_link,
  can_download: true,
  first_seen_at: now,
  last_seen_at: now,
  updated_at: now,
};
});
const { error } = await db.from('documents').upsert([...updates, ...newDocuments], { onConflict: 'id' });
if (error) throw new Error(`Update document Drive links: ${error.message}`);
console.log(JSON.stringify({ linkedExisting: updates.length, addedDriveOnly: newDocuments.length }));
