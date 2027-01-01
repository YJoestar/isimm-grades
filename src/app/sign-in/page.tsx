import { redirect } from 'next/navigation';
import { AuthForm } from '@/app/auth/AuthForm';
import { createServerSupabaseClient, getAuthenticatedUser } from '@/lib/supabase/server';
import { getMySelectedCandidate } from '@/lib/auth/name-candidates';
import { getNameSearchConfig } from '@/lib/auth/name-login';

export const metadata = {
  title: 'Sign in - M-ARK',
  robots: { index: false, follow: false },
};

export default async function SignInPage() {
  const user = await getAuthenticatedUser();
  if (user) {
    // If a candidate is already selected, go to account. Otherwise let the
    // user pick a candidate (optional) but don't block access.
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const selected = await getMySelectedCandidate(supabase);
      if (selected.ok && selected.selection) {
        redirect('/account');
      }
    }
    redirect('/account');
  }

  const minChars = getNameSearchConfig().minLength;
  return <AuthForm minChars={minChars} />;
}
