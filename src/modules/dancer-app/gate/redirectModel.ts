import { APP_HOME_PATH, DANCER_HOME_PATH, accountHome, dancerGate, oldDancerHomeRedirect, type OldDancerHomeFacts } from '@/lib/accountRouting';

/**
 * Where RedirectIfAllowed sends an ALLOWED, signed-in person, or null = no
 * redirect from here (profileTapStep below says what is drawn then). The decision is lib/accountRouting's oldDancerHomeRedirect --
 * the ONE mapping the sign-in chooser and the profile switcher also read --
 * fed the same two organiser reads src/pages/Account.tsx makes (organiser_home_v1,
 * my access requests) under the same query keys. Imported, never restated.
 *
 * - /account/dancer is the dancer side itself: anyone allowed goes to the app,
 *   organisers included (owner report 2026-10-15);
 * - /account and /finish-profile fail CLOSED: organiser-type, a loading or
 *   failed organiser read, or an unknown profile gives no redirect.
 */
type ProfileFact = OldDancerHomeFacts['profile'];

export type RedirectFacts = Omit<OldDancerHomeFacts, 'view' | 'allowed'>;

/** Which old page is showing: /account/dancer, /finish-profile, else /account. Case-folded, as the router matches. */
export const oldDancerView = (pathname: string): OldDancerHomeFacts['view'] => {
  const p = pathname.toLowerCase().replace(/\/+$/, '');
  if (p === DANCER_HOME_PATH) return 'dancer';
  if (p === '/finish-profile') return 'finish';
  return 'resolve';
};

/** RedirectIfAllowed only mounts this for an allowed person; `view` defaults to /account's. */
export const allowedRedirectTarget = (f: RedirectFacts, view: OldDancerHomeFacts['view'] = 'resolve'): string | null =>
  oldDancerHomeRedirect({ ...f, view, allowed: true });

/** A react-query result -> a fact: undefined while loading, null when failed (or paused offline with nothing cached). */
export const queryFact = <T, R>(
  q: { data: T | undefined; isError: boolean; isPending: boolean; isPaused: boolean },
  pick: (d: T) => R,
): R | null | undefined => (q.data !== undefined ? pick(q.data) : q.isError || (q.isPending && q.isPaused) ? null : undefined);

/**
 * What /account, /account/dancer and /finish-profile draw right now:
 * - go: the loading screen, and on to `to`;
 * - leave: the loading screen, while the page itself (pages/Account: its profile guard, its organiser
 *   landing) sends the person on;
 * - loading / failed: the loading screen, or its Try again;
 * - stay: the page, as today.
 * `home` = the home they are on their way to, for the grey shape next time.
 */
export type ProfileTapStep =
  | { kind: 'go'; to: string; home?: 'dancer' }
  | { kind: 'leave'; home?: 'organiser' }
  | { kind: 'loading' | 'failed' | 'stay' };

export type ProfileTapFacts = RedirectFacts & {
  area: 'loading' | 'error' | 'refused' | 'allowed';
  /** /finish-profile only: the person tapped "Set up my profile" (setup-profile/setupMarker). */
  setupMarker?: boolean;
  /** /finish-profile only: questions after the gate's four are still to ask (HoldForMoreQuestions). */
  asksMore?: boolean;
};

const finishStep = (f: ProfileTapFacts, to: string | null): ProfileTapStep => {
  if (f.setupMarker || f.asksMore || f.area === 'refused' || f.area === 'error') return { kind: 'stay' };
  if (f.profile === null || f.profile === 'error' || f.profile === 'no_profile') return { kind: 'stay' };
  if (f.profile === 'loading' || f.profile === 'signed_out' || f.area === 'loading') return { kind: 'loading' };
  if (to) return { kind: 'go', to, home: to === APP_HOME_PATH ? 'dancer' : undefined };
  return { kind: accountHome(f) === 'loading' ? 'loading' : 'stay' };
};

export const profileTapStep = (f: ProfileTapFacts, view: OldDancerHomeFacts['view']): ProfileTapStep => {
  const to = f.area === 'allowed' ? allowedRedirectTarget(f, view) : null;
  if (view === 'finish') return finishStep(f, to);
  const resolve = view === 'resolve';
  if (resolve && f.legacyParams) return { kind: 'stay' };
  const readFailed = resolve && (f.organiserCount === null || f.openRequestCount === null);
  if (f.profile === 'loading' || f.profile === 'signed_out') return { kind: readFailed || f.area === 'error' ? 'failed' : 'loading' };
  // The profile check itself failed: nobody can say yet whether the questions come first.
  if (f.profile === 'error') return { kind: 'failed' };
  // An unfinished profile beats organiser: pages/Account's DancerProfileGate sends them to the questions.
  const unfinished = f.profile !== null && dancerGate(f.profile) === 'gate';
  const home = resolve ? accountHome(f) : 'dancer';
  if (home === 'organiser') return unfinished ? { kind: 'leave' } : { kind: 'leave', home: 'organiser' };
  if (unfinished && f.area === 'refused') return { kind: 'leave' };
  if (readFailed || f.area === 'error') return { kind: 'failed' };
  if (home === 'loading' || f.area === 'loading') return { kind: 'loading' };
  if (f.area === 'refused') return { kind: 'stay' };
  if (to) return { kind: 'go', to, home: to === APP_HOME_PATH ? 'dancer' : undefined };
  return { kind: unfinished ? 'leave' : 'failed' };
};
