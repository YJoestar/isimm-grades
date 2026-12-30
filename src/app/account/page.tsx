import { getFeatureFlags } from '@/lib/config/flags';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { AccountClient } from './AccountClient';

export default async function AccountPage() {
  const [user, flags] = await Promise.all([
    getAuthenticatedUser(),
    Promise.resolve(getFeatureFlags()),
  ]);

  return <AccountClient signedIn={Boolean(user)} nameClaimEnabled={flags.nameClaim} />;
}
