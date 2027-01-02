import { Suspense, useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { GlobalBackground } from '@/components/GlobalBackground';
import { GlobalHeader } from '@/components/GlobalHeader';
import { isFinishProfilePath, isSignupFocusPath, useIsSetupScreen } from '@/lib/focusMode';
import { BottomNav } from '@/components/BottomNav';
import { flags } from '@/lib/featureFlags';
import { isRoleAreaPath } from '@/lib/areaPaths';
import { GlobalFooter } from '@/components/layout/GlobalFooter';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Skeleton } from '@/components/ui/skeleton';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { readSetupMarker } from '@/modules/setup-profile/setupMarker';
import { ProfileGateContext, useAuth, type ProfileGateValue } from '@/hooks/useAuth';

// Lazy: only sign-up focus paths fetch it (and authRouting with it), never every route.
const FocusHeader = lazyWithRetry(() => import('@/components/layout/FocusHeader'));

// Signed-in only: the "Finish your profile" reminder banner + the one hop to
// /finish-profile after sign-in. Lazy so a signed-out first load (nearly every
// visitor) never fetches it, and so its query/RPC code stays off the shell graph.
const ProfileCompletionChrome = lazyWithRetry(() => import('@/components/profile/ProfileCompletionChrome'));

// Signed-in only: "Time for a new photo" while an admin flag is on the
// photo still up (brief face-photo2-s5). Lazy: signed out never fetches it.
const OldPhotoSheet = lazyWithRetry(() => import('@/components/profile/OldPhotoSheet'));

// Teacher + dancer journey: the next visit of a teacher with a compulsory blank. Signed in and flags.teacherDancer only.
const JourneyGate = lazyWithRetry(() => import('@/modules/teacher-way-in/JourneyGate'));

// The chrome failed (chunk load or render): report "no gate" so the rating card
// fails OPEN instead of holding a stashed vote on "loading" for the whole session.
const GateUnavailable = ({ onGate }: { onGate: (value: ProfileGateValue | null) => void }) => {
  useEffect(() => onGate(null), [onGate]);
  return null;
};

// Lazy-load AnimatedRoutes to defer framer-motion out of the initial bundle.
const AnimatedRoutes = lazyWithRetry(() =>
  import('@/components/AnimatedRoutes').then((m) => ({ default: m.AnimatedRoutes })),
);

const AnimatedRoutesFallback = () => (
  <div className="min-h-screen pt-24 px-4 pb-8 bg-background">
    <div className="max-w-4xl mx-auto space-y-4">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-48 w-full rounded-xl" />
      <Skeleton className="h-28 w-full rounded-xl" />
    </div>
  </div>
);

// The Festival Map home route (/city/:slug). On this the footer is suppressed
// (full-bleed map).
const HOME_RE = /^\/city\/[^/]+\/?$/i;

// The dancer area (/app, /app/*) draws its own header and tab bar
// (modules/dancer-app/shell), so the site's header, bottom nav, footer and their
// spacers are not drawn there. Case-folded, as the router matches. Kept inline
// (not imported from the dancer app) so no dancer-app module joins this
// every-page chunk. The teacher way in (/teach, flags.teacherWayIn) is drawn as a full page of its own too.
// The owner's undo of one link per person (?link=1) is drawn inside the site, so it keeps the header and footer.
const isDancerAppPath = (pathname: string, search: string) => {
  const p = pathname.toLowerCase();
  if (flags.teacherWayIn && (p === '/teach' || p.startsWith('/teach/'))) return true;
  if (p.startsWith('/teacher-claim/')) return new URLSearchParams(search).get('link') !== '1';
  return p === '/app' || p.startsWith('/app/');
};

/**
 * Route-aware global chrome. Lives inside BrowserRouter + CityProvider so it can
 * read the location and adapt the footer / bottom-nav for the Festival Map home.
 *
 * `children` is optional for the RR7 framework-mode spike: root.tsx passes the
 * route <Outlet/> in place of the hardwired lazy <AnimatedRoutes/>. The legacy
 * SPA path (App.tsx) passes no children and keeps rendering AnimatedRoutes, so
 * this edit is backwards-compatible.
 */
export function AppChrome({ children }: { children?: React.ReactNode }) {
  const { pathname, search } = useLocation();
  const isHome = HOME_RE.test(pathname);
  const ownChrome = isDancerAppPath(pathname, search);
  // Sign-up focus mode (lib/focusMode): logo + "Not now" only. The /app setup
  // screens are focus paths too, but the dancer-app shell draws those itself, so
  // here only the pre-account /auth paths matter (profileComplete is moot there).
  // Sign-in doors: the cream /auth box draws its own logo strip, so no site header above it either.
  const poster = flags.dancerSignupPoster || (flags.signinDoors && /^\/auth\/?$/i.test(pathname));
  const setupScreen = useIsSetupScreen();
  // Setup screens (profile-state driven, or /finish-profile) are focus mode, and always draw
  // FocusHeader + its spacer, also with the poster flag on.
  const setupFocus = !ownChrome && (setupScreen || isFinishProfilePath(pathname));
  const focus = setupFocus || (!ownChrome && isSignupFocusPath(pathname, search, false, poster));
  const siteChrome = !ownChrome && !focus;
  // The teacher and DJ home and details screens draw their own area bar (modules/areas/shared/RoleAreaFrame): no site
  // header, header spacer or bottom nav there. The footer stays. A set-up step keeps its own FocusHeader as before.
  const roleArea = siteChrome && isRoleAreaPath(pathname);
  // `user` is null on the server and on the first client render alike (auth
  // resolves after hydration), so this cannot cause a hydration mismatch.
  const { user } = useAuth();
  const signedIn = Boolean(user && !user.is_anonymous);
  const userId = user?.id ?? null;
  // Published by the lazy chrome once it has an answer, tagged with whose answer
  // it is; until then a signed-in visitor reads "loading" (nothing blocked, a
  // stashed rating waits), and a signed-out one never meets this gate.
  const [gate, setGate] = useState<{ userId: string | null; value: ProfileGateValue | null } | null>(null);
  const onGate = useCallback((value: ProfileGateValue | null) => setGate({ userId, value }), [userId]);
  const gateValue = !signedIn ? null : gate && gate.userId === userId ? gate.value : 'loading';

  // P491 W2: /finish-profile's poster screens (profile gate loading or no_profile) draw their own full-height page:
  // no FocusHeader and no spacer (and no flash of it before the gate answers).
  const posterSetup =
    isFinishProfilePath(pathname) &&
    signedIn &&
    (gateValue === 'loading' ||
      gateValue?.status === 'no_profile' ||
      // Complete: the nationality, languages and start year questions, or a short "done" card.
      gateValue?.status === 'complete' ||
      (gateValue?.status === 'incomplete' && readSetupMarker(userId) !== null));

  return (
    <ProfileGateContext.Provider value={gateValue}>
      <GlobalBackground />
      {siteChrome && !roleArea && <GlobalHeader />}
      {focus && (!poster || setupFocus) && !posterSetup && (
        <Suspense fallback={null}>
          <FocusHeader />
        </Suspense>
      )}
      {/* Spacer that matches the sticky header height so NO page is blocked behind it. */}
      {!ownChrome && !roleArea && !posterSetup && !(focus && poster && !setupFocus) && <div className="h-[var(--app-header-h,60px)] shrink-0" aria-hidden="true" />}
      {/* Mobile section row: sticky just under the header (md:hidden inside). Not on /app (own chrome). */}
      {siteChrome && !roleArea && !flags.homePolish && <BottomNav />}
      {/* Stays mounted on /app too: it publishes ProfileGateContext (its banner is hidden there by BANNER_HIDDEN_ON). */}
      {signedIn && (
        // A reminder must never take the page down with it: on any failure it renders nothing.
        <ErrorBoundary fallback={<GateUnavailable onGate={onGate} />}>
          <Suspense fallback={null}>
            <ProfileCompletionChrome onGate={onGate} />
          </Suspense>
        </ErrorBoundary>
      )}
      {signedIn && userId && !focus && (
        // A null fallback would show ErrorBoundary's default card: a hidden span is "nothing".
        <ErrorBoundary fallback={<span hidden />}>
          <Suspense fallback={null}>
            <OldPhotoSheet key={userId} userId={userId} />
          </Suspense>
        </ErrorBoundary>
      )}
      {flags.teacherDancer && flags.teacherWayIn && signedIn && userId && (
        <ErrorBoundary fallback={<span hidden />}>
          <Suspense fallback={null}>
            <JourneyGate key={userId} uid={userId} />
          </Suspense>
        </ErrorBoundary>
      )}
      <main id="main-content" className="overflow-x-clip">
        <ErrorBoundary>
          <Suspense fallback={<AnimatedRoutesFallback />}>
            {children ?? <AnimatedRoutes />}
          </Suspense>
        </ErrorBoundary>
      </main>
      {/* Footer is suppressed on the full-bleed map home (both breakpoints). */}
      {!isHome && siteChrome && !/^\/raffles\/?$/.test(pathname) && <GlobalFooter />}
      {!ownChrome && <div className="h-[env(safe-area-inset-bottom)] shrink-0" aria-hidden="true" />}
    </ProfileGateContext.Provider>
  );
}
