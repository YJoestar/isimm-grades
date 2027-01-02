'use server';

import { cookies, headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { checkRateLimit, clientKeyFromHeaders } from '@/lib/auth/rate-limit';
import { readCandidateId, readLoginName } from '@/lib/auth/name-login';
import { findAvailableCandidateById } from '@/lib/auth/name-candidates';
import { mapAuthError } from '@/lib/auth/auth-errors';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createServiceRoleClient } from '@/lib/supabase/admin';

type AuthMessageKey = keyof Dictionary['auth'];

export interface AuthActionState {
  message?: AuthMessageKey;
  tone?: 'error' | 'success';
}

async function withinLimit(action: string, limit: number): Promise<boolean> {
  const requestHeaders = await headers();
  const key = `${action}:${clientKeyFromHeaders(requestHeaders)}`;
  return checkRateLimit(key, limit, 60_000).allowed;
}

/**
 * Name-only entry: the visitor must explicitly choose an available candidate
 * from the bounded name search before an anonymous Supabase session is started.
 * No password, email, OTP, or unlinked "name as display metadata" fallback.
 */
export async function signInAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const name = readLoginName(formData);
  const candidateId = readCandidateId(formData);
  if (!candidateId) {
    return { message: name ? 'selectionRequired' : 'nameRequired', tone: 'error' };
  }

  if (!(await withinLimit('name-sign-in', 10))) {
    return { message: 'rateLimited', tone: 'error' };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { message: 'notConfiguredTitle', tone: 'error' };

  // Validate availability before creating a session.
  const serviceClient = createServiceRoleClient();
  if (serviceClient) {
    const lookup = await findAvailableCandidateById(serviceClient, candidateId);
    if (!lookup.ok) return { message: 'serviceUnavailable', tone: 'error' };
    if (!lookup.candidate) return { message: 'candidateUnavailable', tone: 'error' };
  }

  // Ensure an anonymous session exists (reuse if already signed in).
  let hasSession = false;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (!error && data.user) hasSession = true;
  } catch {
    hasSession = false;
  }

  if (!hasSession) {
    try {
      const { error } = await supabase.auth.signInAnonymously();
      if (error) return mapAuthError(error);
    } catch (error) {
      return mapAuthError(error);
    }

    try {
      const { data, error } = await supabase.auth.getUser();
      if (error) return mapAuthError(error);
      if (!data.user) return { message: 'anonymousAuthFailed', tone: 'error' };
    } catch (error) {
      return mapAuthError(error);
    }
  }

  // Associate the explicitly selected candidate via SECURITY DEFINER RPC.
  const { error: claimError } = await supabase.rpc('select_name_candidate', {
    p_candidate_id: candidateId,
  });
  if (claimError) {
    const code =
      typeof (claimError as { code?: unknown }).code === 'string'
        ? String((claimError as { code?: unknown }).code)
        : '';
    if (code === 'P0002') return { message: 'candidateUnavailable', tone: 'error' };
    // Session is established; retry can reuse it.
    console.error('Name candidate association failed', { code: code || 'unknown' });
    return { message: 'associationFailed', tone: 'error' };
  }

  revalidatePath('/', 'layout');
  redirect('/account');
}

export async function signOutAction(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      // Upstream logout may fail when offline or already revoked; local cleanup continues.
    }
  }

  // Explicitly expire every chunked or unchunked Supabase auth cookie so no stale
  // session fragment survives sign-out even if the server endpoint was unreachable.
  try {
    const cookieStore = await cookies();
    for (const cookie of cookieStore.getAll()) {
      if (/^sb-.+-auth-token/.test(cookie.name)) {
        cookieStore.set(cookie.name, '', {
          path: '/',
          maxAge: 0,
          expires: new Date(0),
          httpOnly: true,
          sameSite: 'lax',
        });
      }
    }
  } catch {
    // Cookie mutation unavailable outside a mutable request context.
  }

  revalidatePath('/', 'layout');
  redirect('/sign-in');
}
