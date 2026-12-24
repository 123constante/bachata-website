import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { flags } from '@/lib/featureFlags';
import { useAuth } from '@/hooks/useAuth';
import { accountPagesStaleTime, APP_ME_PATH, BACK_TO_ME_LABEL } from '@/lib/accountRouting';
import { fetchOrganiserHome, organiserHomeQueryKey } from '@/modules/organiser/shared/selfServeApi';

/**
 * One "Back to Me" link for a dancer on the account pages (flag dancerBackToMe, mounted by GlobalLayout).
 * A dancer = signed in with no organiser profile; an organiser-only user (or an unknown / failed read) sees no link.
 * Same query key and fetcher as src/pages/Account.tsx, so it reads from the cache.
 * Anyone else (organiser-only, signed out, loading, read failed) gets `fallback` -- the page's old back control -- so nobody is left without one.
 */
/** True only when the Back to Me link renders for this person (a dancer: read done, no organiser profile). */
const useShowsBackToMe = (): boolean => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const home = useQuery({ queryKey: organiserHomeQueryKey(user?.id), queryFn: fetchOrganiserHome, enabled: flags.dancerBackToMe && Boolean(user?.id), staleTime: (q) => accountPagesStaleTime(q.state.data, queryClient, user?.id) });
  return Boolean(home.data) && home.data!.organisers.length === 0;
};

const BackToMe = ({ fallback = null }: { fallback?: ReactNode }) => {
  if (!useShowsBackToMe()) return <>{fallback}</>;
  return (
    <Link
      to={APP_ME_PATH}
      data-testid="back-to-me"
      className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap pl-4 pr-2 text-[14px] font-semibold text-[#f5c518] underline underline-offset-2"
    >
      {BACK_TO_ME_LABEL}
    </Link>
  );
};

/** Renders `children` (the page's old back control) unless the Back to Me link renders instead. Lazy-loaded by Settings so flag off never loads this chunk. */
export const UnlessBackToMe = ({ children }: { children: ReactNode }) => (useShowsBackToMe() ? null : <>{children}</>);

export default BackToMe;
