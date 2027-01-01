import { redirect } from 'next/navigation';
import { createServerSupabaseClient, getAuthenticatedUser } from '@/lib/supabase/server';
import { getMySelectedCandidate } from '@/lib/auth/name-candidates';
import { getNameSearchConfig, type SelectedCandidateContext } from '@/lib/auth/name-login';
import { NameSelectClient } from './NameSelectClient';

export const metadata = {
  title: 'Select your name - M-ARK',
  robots: { index: false, follow: false },
};

export default async function NameSelectPage() {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect('/sign-in');
  }

  let initialSelection: SelectedCandidateContext | null = null;
  let selectionLoadFailed = false;

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const result = await getMySelectedCandidate(supabase);
    if (result.ok) initialSelection = result.selection;
    else selectionLoadFailed = true;
  } else {
    selectionLoadFailed = true;
  }

  return (
    <NameSelectClient
      initialSelection={initialSelection}
      selectionLoadFailed={selectionLoadFailed}
      minChars={getNameSearchConfig().minLength}
    />
  );
}
