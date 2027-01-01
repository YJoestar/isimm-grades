import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { getPublicSupabaseConfig } from './config';
import { composeTimeoutFetch } from './fetch';

const AUTH_TIMEOUT_MS = 5000;

export async function createServerSupabaseClient(): Promise<SupabaseClient | null> {
  if (typeof window !== 'undefined') {
    throw new Error('Server-only Supabase client cannot be used in the browser');
  }
  const config = getPublicSupabaseConfig();
  if (!config) return null;

  const cookieStore = await cookies();
  return createServerClient(config.url, config.publishableKey, {
    global: { fetch: composeTimeoutFetch(AUTH_TIMEOUT_MS) },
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
          // Server Components cannot mutate cookies; proxy refreshes sessions.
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

export type SessionContext =
  | { status: 'unauthenticated'; user: null }
  | { status: 'anonymous'; user: User }
  | { status: 'permanent'; user: User };

/**
 * Server-verified session classification. Anonymous Supabase users have
 * Postgres role `authenticated` and JWT/user flag `is_anonymous: true`.
 */
export async function getAuthenticatedSessionContext(): Promise<SessionContext> {
  const user = await getAuthenticatedUser();
  if (!user) return { status: 'unauthenticated', user: null };
  const isAnonymous =
    user.is_anonymous === true || user.app_metadata?.provider === 'anonymous';
  return isAnonymous ? { status: 'anonymous', user } : { status: 'permanent', user };
}
