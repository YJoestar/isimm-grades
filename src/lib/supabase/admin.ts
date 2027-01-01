import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { composeTimeoutFetch } from './fetch';

function readSecretKey(): string | undefined {
  return (
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_KEY?.trim() ||
    undefined
  );
}

/**
 * Privileged server-only client. Never import from a Client Component or return
 * its key to the browser. Used for bounded server reads/writes after explicit
 * server-side authorization and for ingestion/admin work.
 */
export function createServiceRoleClient(): SupabaseClient | null {
  if (typeof window !== 'undefined') {
    throw new Error('Service-role Supabase client must never run in the browser');
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secretKey = readSecretKey();
  if (!url || !secretKey) return null;

  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: { 'User-Agent': 'm-ark-server/0.1' },
      fetch: composeTimeoutFetch(10_000),
    },
  });
}
