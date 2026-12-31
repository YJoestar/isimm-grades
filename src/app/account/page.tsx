import { getFeatureFlags } from '@/lib/config/flags';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { AccountClient } from './AccountClient';
import { getProfileAnalytics } from '@/lib/analytics/profiles';

export default async function AccountPage() {
  const [user, flags] = await Promise.all([
    getAuthenticatedUser(),
    Promise.resolve(getFeatureFlags()),
  ]);
  const profileAnalytics = user ? await getProfileAnalytics(user.id) : { status: 'ready' as const, profiles: [] };
  return <AccountClient signedIn={Boolean(user)} nameClaimEnabled={flags.nameClaim} profileAnalytics={profileAnalytics} />;
}
