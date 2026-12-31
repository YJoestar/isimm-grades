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

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

function credentials(formData: FormData): { email: string; password: string } {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  return { email: email.slice(0, 254), password: password.slice(0, 256) };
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
  const { email, password } = credentials(formData);
  if (!EMAIL_PATTERN.test(email)) return { message: 'emailInvalid', tone: 'error' };
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { message: 'passwordTooShort', tone: 'error' };
  }
  if (!(await withinLimit('sign-in', 10))) return { message: 'rateLimited', tone: 'error' };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { message: 'notConfiguredTitle', tone: 'error' };

  let signedIn = false;
  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return { message: 'invalidCredentials', tone: 'error' };
    }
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
  const { email, password } = credentials(formData);
  if (!EMAIL_PATTERN.test(email)) return { message: 'emailInvalid', tone: 'error' };
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { message: 'passwordTooShort', tone: 'error' };
  }
  if (!(await withinLimit('sign-up', 5))) return { message: 'rateLimited', tone: 'error' };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return { message: 'notConfiguredTitle', tone: 'error' };

  let needsConfirmation = false;
  let created = false;
  try {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return { message: 'signUpBlocked', tone: 'error' };
    created = true;
    needsConfirmation = !data.session;
  } catch {
    return { message: 'serviceUnavailable', tone: 'error' };
  }
  if (created && needsConfirmation) {
    return { message: 'accountCreatedConfirm', tone: 'success' };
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
