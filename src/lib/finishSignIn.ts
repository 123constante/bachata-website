// The after-sign-in work for a sign-in that ends on the page it began on, so never passes through /auth/callback
// (which runs the same steps itself, and draws what they find). Load it lazily.
import type { QueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { signInDeletionTarget } from '@/lib/accountDeletion';
import { claimAtSignIn } from '@/lib/claimMyDancerProfile';
import { claimOrganisersAtSignIn, stashClaimNotice } from '@/lib/claimMyOrganisers';

const running = new Map<string, Promise<void>>();

const run = async (queryClient: QueryClient, userId: string): Promise<void> => {
  // Read alongside the claim: a payment may leave this page at any moment.
  const [, hidden] = await Promise.all([claimAtSignIn(queryClient), signInDeletionTarget(null)]);
  // As /auth/callback: no organiser pages for an account that is hidden.
  if (hidden) return;
  const claimed = await claimOrganisersAtSignIn(userId);
  // Organiser Home says it on the next visit.
  if (claimed.length > 0) stashClaimNotice(claimed);
};

/**
 * Links the pages an admin made for this email, and copies the sign-in email. Call it after any account move, and do not
 * wait for it: it never throws and nothing on the page depends on it. Two calls for one account at a time run once.
 */
export const finishInPageSignIn = async (queryClient: QueryClient): Promise<void> => {
  try {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user || user.is_anonymous) return;
    let work = running.get(user.id);
    if (!work) {
      work = run(queryClient, user.id).finally(() => running.delete(user.id));
      running.set(user.id, work);
    }
    await work;
  } catch {
    /* the next sign-in tries again */
  }
};
