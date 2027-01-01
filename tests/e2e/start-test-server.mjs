import { spawn, execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startMockSupabaseServer } from '../helpers/mock-supabase-server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '../..');
const mockPort = Number(process.env.TEST_MOCK_SUPABASE_PORT || 54399);

const mock = await startMockSupabaseServer({ port: mockPort, anonymousEnabled: true });
const mockUrl = mock.url;

const env = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: mockUrl,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_synthetic_test_key',
  SUPABASE_SECRET_KEY: 'sb_secret_synthetic_test_key',
  PUBLIC_ARCHIVE_ENABLED: 'false',
  NAME_CLAIM_ENABLED: 'false',
  NAME_SEARCH_MIN_CHARS: '3',
  NAME_SEARCH_MAX_RESULTS: '15',
  NAME_SEARCH_RATE_LIMIT_PER_MINUTE: '10',
  ADMIN_USER_ID: '00000000-0000-4000-8000-000000000001',
  NEXT_DIST_DIR: '.next-e2e',
};

const child = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '-p', '3000', '-H', '127.0.0.1'], {
  cwd: projectRoot,
  stdio: ['ignore', 'pipe', 'pipe'],
  env,
});

child.stdout.on('data', (d) => process.stdout.write(d));
child.stderr.on('data', (d) => process.stderr.write(d));

let shuttingDown = false;
async function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  try {
    if (process.platform === 'win32') {
      try { execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: 'ignore' }); } catch {}
    } else {
      child.kill('SIGTERM');
    }
  } finally {
    try { await mock.close(); } catch {}
    process.exit(code);
  }
}

process.on('SIGINT', () => { void shutdown(0); });
process.on('SIGTERM', () => { void shutdown(0); });
child.on('exit', (code) => { if (!shuttingDown) void shutdown(code ?? 0); });
