import { NextResponse } from 'next/server';
import { isAdminUser } from '@/lib/auth/admin';
import { getFeatureFlags } from '@/lib/config/flags';
import { getAuthenticatedUser } from '@/lib/supabase/server';

const NO_STORE = { 'Cache-Control': 'private, no-store' };

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401, headers: NO_STORE });
  }
  if (!isAdminUser(user)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403, headers: NO_STORE });
  }
  // Only non-identifying server flags; never return user identifiers or tokens.
  return NextResponse.json({ admin: true, flags: getFeatureFlags() }, { headers: NO_STORE });
}
