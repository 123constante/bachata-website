import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';
import { APP_ME_PATH, BACK_TO_ME_LABEL } from '@/lib/accountRouting';
import { fetchOrganiserHome, organiserHomeQueryKey } from '@/modules/organiser/shared/selfServeApi';

/**
 * One "Back to Me" link for a dancer on the account pages (flag dancerBackToMe, mounted by GlobalLayout).
 * A dancer = signed in with no organiser profile; an organiser-only user (or an unknown / failed read) sees no link.
 * Same query key and fetcher as src/pages/Account.tsx, so it reads from the cache.
 * Anyone else (organiser-only, signed out, loading, read failed) gets `fallback` -- the page's old back control -- so nobody is left without one.
 */
const BackToMe = ({ fallback = null }: { fallback?: ReactNode }) => {
  const { user } = useAuth();
  useLocation();
  const home = useQuery({ queryKey: organiserHomeQueryKey(user?.id), queryFn: fetchOrganiserHome, enabled: Boolean(user?.id) });
  if (!home.data || home.data.organisers.length > 0) return <>{fallback}</>;
  return (
    <Link
      to={APP_ME_PATH}
      data-testid="back-to-me"
      className="inline-flex min-h-[44px] items-center px-4 text-[14px] font-semibold text-[#f5c518] underline underline-offset-2"
    >
      {BACK_TO_ME_LABEL}
    </Link>
  );
};

export default BackToMe;
