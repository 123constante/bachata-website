import type { ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { TimedProfileLoading } from '@/components/profile-loading/ProfileLoading';
import { useAuth } from '@/hooks/useAuth';
import { ACCOUNT_HOME_PATH, APP_WELCOME_PATH, RETURN_TO_PARAM } from '@/lib/accountRouting';
import { eventReturnFromBridge, eventSignupQuestionsActive } from '@/lib/authRouting';
import { flags } from '@/lib/featureFlags';
import { readHomeShape } from '@/lib/profileHomeShape';
import { DancerAppShell } from '../shell/DancerAppShell';
import { DANCER_HOME } from '../shell/routes';
import { useDancerArea } from './useDancerArea';
import { ViewOnlyContext, admitsViewOnly } from './viewOnly';

/** The real dancer shell (top bar, tabs) around the loading screen's middle. */
export const DancerLoadingFrame = ({ middle }: { middle: ReactNode }) => (
  <Routes>
    <Route element={<DancerAppShell />}>
      <Route path="*" element={middle} />
    </Route>
  </Routes>
);

/**
 * Stands in front of every /app route, INSIDE AuthGuard (so the person is
 * signed in by the time this renders). Allowed -> the app; not allowed -> today's
 * /account; the gate read failed -> still CLOSED, but the address is kept and the
 * standard "could not load" screen offers Try again; loading -> on Home,
 * for an account this phone knows as a dancer, the same loading screen /account draws;
 * else a quiet placeholder in the app's own colours (the shell reads the person's own
 * dancer row, so it is not drawn for someone the gate may refuse).
 * /account never sends a person back here on a failed or refused read, so the two cannot loop.
 * The one exception (gate/viewOnly): with ticketing on, a not-allowed person may
 * open /app/tickets view-only; every other path still goes to /account.
 */
export const DancerAreaGate = ({ children }: { children: ReactNode }) => {
  const area = useDancerArea();
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  const queryClient = useQueryClient();
  if (area.status === 'loading') {
    if (pathname.replace(/\/+$/, '') === DANCER_HOME && readHomeShape(user?.id) === 'dancer') {
      return <DancerLoadingFrame middle={<TimedProfileLoading shape="dancer" />} />;
    }
    return (
      <div data-profile="dancer" className="dancer-app-loading" aria-busy="true" data-testid="dancer-app-gate-loading">
        <span className="sr-only">Loading&hellip;</span>
      </div>
    );
  }
  if (area.status === 'error' || !area.allowed) {
    if (admitsViewOnly(pathname, flags.publicTicketing)) {
      // A failed gate read is not a 'no': the person is admitted to the tickets route only, but not
      // marked view-only, so a finished dancer is never shown as locked out by a network blip.
      return <ViewOnlyContext.Provider value={area.status !== 'error'}>{children}</ViewOnlyContext.Provider>;
    }
    // P506 (switch on): the questions refused, but they were heading back to an event: go there, not /account.
    if (eventSignupQuestionsActive() && pathname.replace(/\/+$/, '') === APP_WELCOME_PATH) {
      const bridge = new URLSearchParams(search).get(RETURN_TO_PARAM);
      if (eventReturnFromBridge(bridge)) return <Navigate to={bridge as string} replace />;
    }
    if (area.status === 'error') {
      // Cancel first: a request that hangs would only be joined again.
      const gateRead = { queryKey: ['dancer-area-gate'] };
      const retry = () => void queryClient.cancelQueries(gateRead).then(() => queryClient.refetchQueries(gateRead));
      return <TimedProfileLoading shape="unknown" failed onRetry={retry} />;
    }
    return <Navigate to={ACCOUNT_HOME_PATH} replace />;
  }
  return <>{children}</>;
};
