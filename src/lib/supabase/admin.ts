import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Privileged server-only client. Never import from a Client Component or return
 * its key to the browser. Used for ingestion and narrowly scoped admin work.
 */
export function createServiceRoleClient(): SupabaseClient | null {
  if (typeof window !== 'undefined') {
    throw new Error('Service-role Supabase client must never run in the browser');
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !secretKey) return null;

  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: { 'User-Agent': 'm-ark-server/0.1' },
      fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(10000) }),
    },
  });
}
