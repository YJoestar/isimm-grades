import { describe, expect, it } from 'vitest';
import type { User } from '@supabase/supabase-js';
import { isAdminUser } from '@/lib/auth/admin';

function user(overrides: Partial<User> = {}): User {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    app_metadata: {},
    user_metadata: {},
    ...overrides,
  } as User;
}

describe('single-admin authorization', () => {
  const pinned = '22222222-2222-4222-8222-222222222222';

  it('denies anonymous callers', () => {
    expect(isAdminUser(null, { ADMIN_USER_ID: pinned })).toBe(false);
  });

  it('allows only the pinned immutable UUID', () => {
    expect(isAdminUser(user({ id: pinned }), { ADMIN_USER_ID: pinned })).toBe(true);
    expect(isAdminUser(user({ id: '33333333-3333-4333-8333-333333333333' }), { ADMIN_USER_ID: pinned })).toBe(false);
  });

  it('ignores client-editable user_metadata role', () => {
    expect(
      isAdminUser(user({ user_metadata: { role: 'admin' } }), { ADMIN_USER_ID: pinned }),
    ).toBe(false);
  });

  it('falls back to server-managed app_metadata role only when no UUID is pinned', () => {
    expect(
      isAdminUser(user({ app_metadata: { role: 'admin' } }), {}),
    ).toBe(true);
    expect(
      isAdminUser(user({ user_metadata: { role: 'admin' } }), {}),
    ).toBe(false);
  });

  it('fails closed when neither trusted source is configured', () => {
    expect(isAdminUser(user(), {})).toBe(false);
  });

  it('denies anonymous users even when pinned or app_metadata says admin', () => {
    const anonPinned = user({ id: pinned, is_anonymous: true } as Partial<User>);
    expect(isAdminUser(anonPinned, { ADMIN_USER_ID: pinned })).toBe(false);

    const anonProvider = user({
      id: pinned,
      is_anonymous: true,
      app_metadata: { role: 'admin', provider: 'anonymous' },
    } as Partial<User>);
    expect(isAdminUser(anonProvider, { ADMIN_USER_ID: pinned })).toBe(false);

    const providerOnly = user({
      app_metadata: { role: 'admin', provider: 'anonymous' },
    });
    expect(isAdminUser(providerOnly, {})).toBe(false);
  });

  it('allows a non-anonymous pinned admin', () => {
    expect(
      isAdminUser(user({ id: pinned, is_anonymous: false, app_metadata: { provider: 'email' } } as Partial<User>), {
        ADMIN_USER_ID: pinned,
      }),
    ).toBe(true);
  });
});
