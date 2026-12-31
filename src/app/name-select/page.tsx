import { getFeatureFlags } from '@/lib/config/flags';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { NameSelectClient } from './NameSelectClient';
import { redirect } from 'next/navigation';

export default async function NameSelectPage() {
  const [user, flags] = await Promise.all([
    getAuthenticatedUser(),
    Promise.resolve(getFeatureFlags()),
  ]);

  if (!user) {
    redirect('/sign-in');
  }

  if (!flags.nameClaim) {
    redirect('/account');
  }

  return <NameSelectClient />;
}
