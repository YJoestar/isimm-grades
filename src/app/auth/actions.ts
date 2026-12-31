'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { checkRateLimit, clientKeyFromHeaders } from '@/lib/auth/rate-limit';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getFeatureFlags } from '@/lib/config/flags';

type AuthMessageKey = keyof Dictionary['auth'];

export interface AuthActionState {
  message?: AuthMessageKey;
  tone?: 'error' | 'success';
}

function nameOf(formData: FormData): string {
  return String(formData.get('name') ?? '').trim().slice(0, 120);
}

async function nameExists(serviceClient: ReturnType<typeof import('@/lib/supabase/admin').createServiceRoleClient> | null, name: string): Promise<boolean> {
  if (!serviceClient) return true;
  const needle = name.trim().toLowerCase().slice(0, 120);
  if (!needle) return false;
  const { data } = await serviceClient
    .from('student_name_candidates')
    .select('id, display_name, normalized_full_name')
    .ilike('display_name', `%${needle}%`)
    .limit(1);
  if (data && data.length > 0) return true;
  const { data: normData } = await serviceClient
    .from('student_name_candidates')
    .select('id')
    .ilike('normalized_full_name', `%${needle}%`)
    .limit(1);
  return Boolean(normData && normData.length > 0);
}

async function withinLimit(action: string, limit: number): Promise<boolean> {
  const requestHeaders = await headers();
  const key = `${action}:${clientKeyFromHeaders(requestHeaders)}`;
  return checkRateLimit(key, limit, 60_000).allowed;
}

export async function signInAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const name = nameOf(formData);
  if (!name) return { message: 'emailInvalid', tone: 'error' };
  if (!(await withinLimit('sign-in', 10))) return { message: 'rateLimited', tone: 'error' };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { message: 'notConfiguredTitle', tone: 'error' };

  const serviceClient = (await import('@/lib/supabase/admin')).createServiceRoleClient();
  if (!(await nameExists(serviceClient, name))) {
    return { message: 'invalidCredentials', tone: 'error' };
  }

  let signedIn = false;
  try {
    const { error } = await supabase.auth.signInAnonymously({ options: { data: { name } } });
    if (error) return { message: 'invalidCredentials', tone: 'error' };
    signedIn = true;
  } catch {
    return { message: 'serviceUnavailable', tone: 'error' };
  }
  if (signedIn) {
    revalidatePath('/', 'layout');
    redirect('/account');
  }
  return { message: 'serviceUnavailable', tone: 'error' };
}

export async function signUpAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const name = nameOf(formData);
  if (!name) return { message: 'emailInvalid', tone: 'error' };
  if (!(await withinLimit('sign-up', 5))) return { message: 'rateLimited', tone: 'error' };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { message: 'notConfiguredTitle', tone: 'error' };

  const serviceClient2 = (await import('@/lib/supabase/admin')).createServiceRoleClient();
  if (!(await nameExists(serviceClient2, name))) {
    return { message: 'invalidCredentials', tone: 'error' };
  }

  let created = false;
  try {
    const { error } = await supabase.auth.signInAnonymously({ options: { data: { name } } });
    if (error) return { message: 'signUpBlocked', tone: 'error' };
    created = true;
  } catch {
    return { message: 'serviceUnavailable', tone: 'error' };
  }
  if (created) {
    revalidatePath('/', 'layout');
    const flags = getFeatureFlags();
    redirect(flags.nameClaim ? '/name-select' : '/account');
  }
  return { message: 'serviceUnavailable', tone: 'error' };
}

export async function signOutAction(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    try {
      await supabase.auth.signOut();
    } catch {
      // Do not leak upstream errors; local session state is cleared by redirect.
    }
  }
  revalidatePath('/', 'layout');
  redirect('/');
}
