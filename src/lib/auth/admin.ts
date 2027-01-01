import type { User } from '@supabase/supabase-js';

/**
 * Single-admin authorization. Trust only a server-configured immutable UUID or
 * a server-managed app_metadata role; user_metadata is client-editable.
 * Anonymous Supabase users are always denied, even if their UUID were pinned or
 * app_metadata were misconfigured. Fails closed when neither is configured.
 */
export function isAdminUser(
  user: User | null | undefined,
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (!user) return false;
  if (user.is_anonymous === true || user.app_metadata?.provider === 'anonymous') return false;
  const pinnedId = env.ADMIN_USER_ID?.trim();
  if (pinnedId) return user.id === pinnedId;
  return user.app_metadata?.role === 'admin';
}
