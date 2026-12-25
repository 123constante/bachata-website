import { Suspense, useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useAuth } from '@/hooks/useAuth';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
// Here, not only in the lazy half: the loading screen is never drawn before its styles.
import '@/components/profile-loading/profileLoading.css';
import { useDancerArea } from './useDancerArea';

const AllowedRedirect = lazyWithRetry(() => import('./AllowedRedirect'));

/** The loading screen's own code is not here yet: a plain white page, and after 15 seconds (or at once when it failed) Try again. */
const Blank = ({ failed = false }: { failed?: boolean }) => {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setLate(true), 15_000);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div className="fixed inset-0 z-[70] bg-white px-4 pt-[120px] text-center text-[15px] text-[#1d0a03]" aria-busy={!(failed || late)} data-testid="profile-loading">
      {failed || late ? (
        <div role="alert">
          <b className="block text-[20px]">We could not load this</b>
          Check your signal, then try again.
          <button type="button" className="mx-auto mt-[18px] block min-h-[52px] min-w-[220px] rounded-[14px] bg-[#b9481a] text-[16px] font-bold text-white" onClick={() => window.location.reload()}>Try again</button>
        </div>
      ) : (
        <span className="sr-only">Loading&hellip;</span>
      )}
    </div>
  );
};

/**
 * Wraps the /account, /account/dancer and /finish-profile route ELEMENTS
 * (AnimatedRoutes.tsx). A signed-in person sees ONE loading screen until it is
 * decided where they go; the page behind it is drawn only when they stay on it.
 *
 * - still resolving who this is: the loading screen;
 * - signed out (or sign-in could not be checked): the page, whose own AuthGuard
 *   sends them to sign in; no gate request;
 * - signed in: AllowedRedirect (lazy) decides and draws. If its code does not
 *   load: Try again, except /finish-profile, which works on its own.
 */
export const RedirectIfAllowed = ({ children }: { children: ReactNode }) => {
  const { user, isLoading } = useAuth();
  const { pathname } = useLocation();
  // Asked here, not in the lazy half: the answer is on its way while that code loads.
  const area = useDancerArea();
  if (isLoading) return <Blank />;
  if (!user || user.is_anonymous) return <>{children}</>;
  const finish = /^\/finish-profile\/*$/i.test(pathname);
  return (
    <ErrorBoundary fallback={finish ? children : <Blank failed />}>
      <Suspense fallback={<Blank />}>
        <AllowedRedirect key={user.id} area={area}>{children}</AllowedRedirect>
      </Suspense>
    </ErrorBoundary>
  );
};

export default RedirectIfAllowed;
