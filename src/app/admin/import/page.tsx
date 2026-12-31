import { getFeatureFlags } from '@/lib/config/flags';
import { getAuthenticatedUser } from '@/lib/supabase/server';
import { isAdminUser } from '@/lib/auth/admin';
import { AdminImportClient } from './AdminImportClient';
import { notFound } from 'next/navigation';

export default async function AdminImportPage() {
  const [user, flags] = await Promise.all([
    getAuthenticatedUser(),
    Promise.resolve(getFeatureFlags()),
  ]);

  if (!user || !isAdminUser(user)) {
    return notFound();
  }

  return <AdminImportClient adminSyncEnabled={flags.adminSync} />;
}
