import { Suspense, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient, type Query } from '@tanstack/react-query';
import { ProfileGateContext, useAuth } from '@/hooks/useAuth';
import { profileCompletionQueryKey } from '@/hooks/useProfileCompletion';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ProfileLoadingCover, TimedProfileLoading } from '@/components/profile-loading/ProfileLoading';
import { photoOnly } from '@/lib/authRouting';
import { flags } from '@/lib/featureFlags';
import { DancerApp, OrganiserArea, OrganiserP3Area, R4Home, R4Shell } from '@/lib/homeChunks';
import { myPersonaQueryKey } from '@/lib/myPersona';
import { readHomeShape, rememberHomeShape } from '@/lib/profileHomeShape';
import { accountPagesStaleTime, ACCOUNT_HOME_PATH, RETURN_TO_PARAM, isLegacyAccountLink } from '@/lib/accountRouting';
import {
  fetchMyAccessRequests,
  fetchOrganiserHome,
  myAccessRequestsQueryKey,
  organiserHomeQueryKey,
} from '@/modules/organiser/shared/selfServeApi';
import { readSetupMarker } from '@/modules/setup-profile/setupMarker';
import { useMoreQuestions } from '@/modules/setup-profile/useMoreQuestions';
import { allowedRedirectTarget, oldDancerView, profileTapStep, queryFact, type ProfileTapFacts } from './redirectModel';
import type { DancerAreaState } from './useDancerArea';
// The organiser shape is drawn with the real organiser frame's classes.
import '@/modules/organiser/p3/theme/p3.css';
import '@/modules/organiser/p3/r4/r4.css';

/** The organiser home's code, asked for while /account is still deciding. A miss is retried by the home itself. */
const preloadOrganiserHome = (): Promise<unknown> =>
  flags.organiserP3
    ? Promise.all([OrganiserP3Area.preload(), R4Shell.preload(), R4Home.preload(), flags.signinHint ? null : OrganiserArea.preload()])
    : Promise.resolve();

/** The code of the home a redirect lands on, when it is one of the two. */
const preloadHome = (to: string): Promise<unknown> => {
  if (to.startsWith('/app')) return DancerApp.preload();
  return to.startsWith('/account/p3') ? preloadOrganiserHome() : Promise.resolve();
};

/**
 * The deciding half of RedirectIfAllowed, in its own lazy chunk: only a signed-in
 * person ever loads it, so the organiser reads' code stays off every other
 * visitor's first load. Same reads, keys and fetchers as src/pages/Account.tsx,
 * so /account opens from the cache either way.
 *
 * Draws the ONE loading screen until redirectModel's profileTapStep has decided,
 * then replace-redirects, lets the page send the person on underneath the loading
 * screen, or shows the page. A page once shown stays mounted (it may hold typed
 * answers): from then on only a redirect can end it.
 */
const AllowedRedirect = ({ area, children }: { area: DancerAreaState; children: ReactNode }) => {
  const { user } = useAuth();
  const userId = user?.id;
  const queryClient = useQueryClient();
  const { pathname, search, hash } = useLocation();
  const gate = useContext(ProfileGateContext);
  const view = oldDancerView(pathname);
  const legacyParams = pathname.toLowerCase() === ACCOUNT_HOME_PATH && isLegacyAccountLink(search, hash);
  const enabled = Boolean(userId) && !legacyParams;
  const home = useQuery({ queryKey: organiserHomeQueryKey(userId), queryFn: fetchOrganiserHome, enabled, staleTime: (q) => accountPagesStaleTime(q.state.data, queryClient, userId) });
  const requests = useQuery({ queryKey: myAccessRequestsQueryKey(userId), queryFn: fetchMyAccessRequests, enabled });
  // /finish-profile?returnTo=/account/o (the organiser link, via the gate) carries on into onboarding.
  const returnTo = new URLSearchParams(search).get(RETURN_TO_PARAM);
  // HoldForMoreQuestions says "loading" while those questions are asked; the page itself draws them.
  const held = view === 'finish' && gate === 'loading' && queryClient.getQueryData<{ status?: string }>(profileCompletionQueryKey(userId))?.status === 'complete';
  const more = useMoreQuestions(userId, held, returnTo);

  const facts: ProfileTapFacts = {
    area: area.status !== 'ready' ? area.status : area.allowed ? 'allowed' : 'refused',
    legacyParams,
    organiserCount: queryFact(home, (d) => d.organisers.length),
    openRequestCount: queryFact(requests, (d) => d.filter((r) => r.status === 'open').length),
    profile: gate === null ? null : gate === 'loading' ? 'loading' : gate.status,
    photoOnly: gate !== null && gate !== 'loading' && gate.status === 'incomplete' && photoOnly(gate.missing),
    returnTo,
    // P491: tapped "Set up my profile": /finish-profile draws the questions and "You're in" itself, until Carry on.
    setupMarker: view === 'finish' && readSetupMarker(userId) !== null,
    asksMore: held && (more.failed || more.missing.length + more.extras.length > 0),
  };
  const step = profileTapStep(facts, view);

  const [shown, setShown] = useState(false);
  if (step.kind === 'stay' && !shown) setShown(true);
  // A page mounted to send the person on stays mounted too: it asks the failed read again, which reads as
  // loading, and unmounting it then would remount it and ask for ever.
  const [sending, setSending] = useState(false);
  // The page itself sends an organiser on, so it is not mounted until that home's code is here.
  const [organiserReady, setOrganiserReady] = useState(false);
  const waiting = step.kind === 'leave' && step.home === 'organiser' && !organiserReady && !sending;
  const leaving = step.kind === 'leave' && !waiting;
  if (leaving && !sending) setSending(true);
  // Read once: the shape on screen never changes while the person looks at it.
  const [shape] = useState(() => readHomeShape(userId));

  const goingHome = step.kind === 'go' || step.kind === 'leave' ? step.home : undefined;
  useEffect(() => {
    if (userId && goingHome) rememberHomeShape(userId, goingHome);
  }, [userId, goingHome]);
  const organiserNext = shape === 'organiser' || goingHome === 'organiser';
  useEffect(() => {
    if (!organiserNext) return;
    const go = () => setOrganiserReady(true);
    preloadOrganiserHome().then(go, go);
  }, [organiserNext]);

  const retry = () => {
    // No answer from the profile check's own code (its chunk did not load), or the home's code is
    // still on its way: only a reload asks again.
    if (gate === null || target || waiting) return window.location.reload();
    const roots = new Set(['dancer-area-gate', ...[organiserHomeQueryKey(userId), myAccessRequestsQueryKey(userId), profileCompletionQueryKey(userId), myPersonaQueryKey(userId)].map((k) => k[0])]);
    const unanswered = (q: Query) => roots.has(String(q.queryKey[0])) && q.state.data === undefined;
    // Cancel first: a request that hangs would only be joined again.
    void queryClient.cancelQueries({ predicate: unanswered }).then(() => queryClient.refetchQueries({ predicate: unanswered, type: 'active' }));
  };

  const covered = !shown && step.kind !== 'stay';
  const target = shown ? (facts.area === 'allowed' && !facts.setupMarker ? allowedRedirectTarget(facts, view) : null) : step.kind === 'go' ? step.to : null;
  // The home's code first: the loading screen stays until the next page can draw at once.
  // A miss goes on too: the route asks again, or says so.
  const [arrived, setArrived] = useState<string | null>(null);
  useEffect(() => {
    if (!target) return;
    let live = true;
    const go = () => {
      if (live) setArrived(target);
    };
    preloadHome(target).then(go, go);
    return () => {
      live = false;
    };
  }, [target]);
  const plain = <TimedProfileLoading shape={shape} failed={step.kind === 'failed'} onRetry={retry} />;
  return (
    <>
      {covered && (
        <ProfileLoadingCover>
          {shape === 'dancer' ? (
            <ErrorBoundary fallback={plain}>
              <Suspense fallback={plain}><DancerApp middle={plain} /></Suspense>
            </ErrorBoundary>
          ) : plain}
        </ProfileLoadingCover>
      )}
      {(shown || sending || step.kind === 'stay' || leaving) && <Suspense fallback={covered ? null : <ProfileLoadingCover>{plain}</ProfileLoadingCover>}>{children}</Suspense>}
      {target && arrived === target && <Navigate to={target} replace />}
    </>
  );
};

export default AllowedRedirect;
