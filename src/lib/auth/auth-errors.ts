import type { Dictionary } from '@/lib/i18n/dictionaries';

export type AuthMessageKey = keyof Dictionary['auth'];

export interface MappedAuthError {
  message: AuthMessageKey;
  tone: 'error';
}

/**
 * Maps Supabase Auth / network failures to safe, truthful dictionary keys.
 * Never returns `invalidCredentials` for an upstream Auth failure: anonymous
 * sign-in being disabled is a server configuration problem, not a wrong name.
 */
export function mapAuthError(error: unknown): MappedAuthError {
  if (!error || typeof error !== 'object') {
    return { message: 'serviceUnavailable', tone: 'error' };
  }
  const candidate = error as {
    code?: unknown;
    status?: unknown;
    message?: unknown;
    name?: unknown;
  };
  const code = typeof candidate.code === 'string' ? candidate.code : '';
  const status = typeof candidate.status === 'number' ? candidate.status : 0;
  const rawMessage = typeof candidate.message === 'string' ? candidate.message.toLowerCase() : '';

  if (
    code === 'anonymous_provider_disabled' ||
    (status === 422 && rawMessage.includes('anonymous'))
  ) {
    return { message: 'anonymousDisabled', tone: 'error' };
  }

  if (code === 'captcha_failed' || code === 'captcha_token_missing') {
    return { message: 'captchaFailed', tone: 'error' };
  }

  if (
    status === 429 ||
    code === 'over_request_rate_limit' ||
    code === 'too_many_requests'
  ) {
    return { message: 'rateLimited', tone: 'error' };
  }

  if (
    status === 0 ||
    status >= 500 ||
    candidate.name === 'AuthRetryableFetchError' ||
    candidate.name === 'AuthUnknownError'
  ) {
    return { message: 'serviceUnavailable', tone: 'error' };
  }

  // Anonymous sign-in has no password/email credentials; any other Auth API
  // rejection (e.g. sign-ups disabled or provider misconfiguration) is still a
  // configuration/service issue, never "name not found".
  return { message: 'anonymousAuthFailed', tone: 'error' };
}
