import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { getPublicSupabaseConfig } from './config';

const AUTH_TIMEOUT_MS = 5000;

function serverFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return fetch(input, {
    ...init,
    signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
  });
}

export async function createServerSupabaseClient(): Promise<SupabaseClient | null> {
  if (typeof window !== 'undefined') {
    throw new Error('Server-only Supabase client cannot be used in the browser');
  }
  const config = getPublicSupabaseConfig();
  if (!config) return null;

  const cookieStore = await cookies();
  return createServerClient(config.url, config.publishableKey, {
    global: { fetch: serverFetch },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components cannot mutate cookies; middleware refreshes sessions.
        }
      },
    },
  });
}

/** Always use getUser() for authorization; never trust an unvalidated cookie payload. */
export async function getAuthenticatedUser(): Promise<User | null> {
  const client = await createServerSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client.auth.getUser();
    return error ? null : data.user;
  } catch {
    return null;
  }
}
