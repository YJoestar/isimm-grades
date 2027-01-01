import { createServerSupabaseClient, getAuthenticatedUser } from '@/lib/supabase/server';
import { getMySelectedCandidate } from '@/lib/auth/name-candidates';
import type { SelectedCandidateContext } from '@/lib/auth/name-login';
import { getProfileGradesDashboard, type ProfileGradesDashboardData } from '@/lib/analytics/profile-grades';
import { isAdminUser } from '@/lib/auth/admin';
import { AccountClient } from './AccountClient';

export const metadata = {
  title: 'Account - M-ARK',
  robots: { index: false, follow: false },
};

export default async function AccountPage() {
  const user = await getAuthenticatedUser();
  let selection: SelectedCandidateContext | null = null;
  let selectionLoadFailed = false;
  let gradesDashboard: ProfileGradesDashboardData | null = null;

  if (user) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const result = await getMySelectedCandidate(supabase);
      if (result.ok) selection = result.selection;
      else selectionLoadFailed = true;
    } else {
      selectionLoadFailed = true;
    }
  }

  if (selection?.candidateId) {
    gradesDashboard = await getProfileGradesDashboard(selection.candidateId);
  }

  return (
    <AccountClient
      signedIn={Boolean(user)}
      selection={selection}
      selectionLoadFailed={selectionLoadFailed}
      isAdmin={user ? isAdminUser(user) : false}
      gradesDashboard={gradesDashboard}
    />
  );
}

