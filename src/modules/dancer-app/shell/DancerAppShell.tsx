import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { House, Lock, Moon, SlidersHorizontal, Ticket, UserRound } from 'lucide-react';
import { EmberWorld } from '@/modules/organiser/ui';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { TICKET_TEASER_ENABLED } from '../screens/teaser/teaserFlag';
import { DANCER_LAYOUT_C_ENABLED } from '../screens/home/layoutCFlag';
import { FOCUS_NOT_NOW_LABEL } from '@/lib/focusMode';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import '../theme/dancer.css';
import '../theme/dancer-color.css';
import '../theme/gigPoster.css';
import { fetchMyDancerEdit } from '../api/rpc';
import { myDancerEditKey } from '../api/useMyDancerEdit';
import { DancerApiError } from '../api/errors';
import { useViewOnly } from '../gate/viewOnly';
import { profileIncomplete } from '../screens/tickets/profileIncomplete';
import '../screens/tickets/tickets.css';
import { TeaserContext, teaserState } from '../screens/teaser/teaserGate';
import '../screens/teaser/teaser.css';
import { DANCER_BELL_ENABLED } from './bellFlag';
import { GIG_POSTER_ENABLED, loadGigPosterFonts } from './gigPosterFlag';
// Brief 6 (F13): the tab-word contrast fix and Edit's access fixes hang off this attribute; switch off = no attribute.
import { editFinishFlag } from '../screens/edit/editFinishFlag';
import { questionsHref } from '@/modules/setup-profile/questionOrder';
import { useMustFinish } from '@/modules/setup-profile/useMoreQuestions';
import { lockedPageTo, mayBeFocus, requiredDone, shellChrome } from './focusChrome';
import { ProfileSheetProvider, useProfileSheet } from './profileSheet';
import { activeTabFor, isPartyChatPath, photoAskKind, shellTabs, type DancerTab } from './routes';
import { SiteHomeLink } from './SiteHomeLink';
import { ShellToast } from './shellToast';
import { useSendHeldRatings } from '../screens/nights/heldRatings';
import { LeaveGuardProvider, type LeaveGuard } from './leaveGuard';

const TAB_ICON: Record<DancerTab['id'], typeof House> = {
  tickets: Ticket,
  home: House,
  nights: Moon,
  me: UserRound,
  options: SlidersHorizontal,
};

/**
 * The dancer app frame (Ember look, D115): header with the "Bachata Calendar" home
 * link top-left (D120: the one way out to the site; D131: no Events button), the
 * profile-type label, and the Switch-profile picture top-right, shown only for
 * a person with 2+ profiles (D129); the screen in the middle; four bottom tabs.
 * Every control is at least 44px tall (px, not rem: see theme/dancer.css). The
 * global header, bottom nav and footer are hidden on /app/* by AppChrome, so
 * this is the only chrome on screen.
 *
 * Setup focus mode (audit H5): while the required steps are not done, the
 * setup paths (lib/focusMode isSignupFocusPath) get only the logo and a small
 * "Not now" -- no tabs, no Events, no picture, so one tap cannot abandon setup
 * by accident. "Not now" stays signed in and deletes nothing.
 *
 * The theme sheet is imported HERE and nowhere else, and only applies under
 * [data-profile="dancer"].
 */
// Switch profile: the ONE shared sheet (components/account/profiles), in its own
// lazy chunk so its organiser reads stay off this shell's first load. Declared
// here, not through a shared wrapper module: a module both shells import becomes
// one more first-load chunk on each (perf-budgets.json chunk ratchet).
// D129: SwitcherGate renders it only for a person with 2+ profiles.
const SwitcherGate = lazyWithRetry(() => import('./SwitcherGate'));
// Dancer bell (brief #1938): its own lazy chunk, only requested with the flag on, so flag OFF
// loads and reads nothing extra.
const DancerBell = lazyWithRetry(() => import('./DancerBell'));

export const DancerAppShell = () => {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  // The page before this one: leaving the questions ("Not now") must not open them again.
  const [trail, setTrail] = useState<{ here: string; before: string | null }>({ here: pathname, before: null });
  if (trail.here !== pathname) setTrail({ here: pathname, before: trail.here });
  // The same cache entry every dancer screen reads (api/useMyDancerEdit), and only on
  // a path that can be focus: the other screens never wait on it.
  const candidate = mayBeFocus(pathname, search);
  // Option A: with ticketing on, the same read also says whether the profile is unfinished
  // (the amber bar and the tab locks). Never for a view-only visitor: the member RPC refuses them.
  const viewOnly = useViewOnly();
  const ticketsOn = flags.publicTicketing;
  const profile = useQuery({
    queryKey: myDancerEditKey(user?.id),
    queryFn: fetchMyDancerEdit,
    enabled: Boolean(user?.id) && (candidate || (ticketsOn && !viewOnly)),
  });
  const noProfile = profile.error instanceof DancerApiError && profile.error.code === 'no_profile';
  const read = {
    status: profile.data ? 'success' : noProfile ? 'no_profile' : profile.isError ? 'error' : 'pending',
    requiredDone: requiredDone(profile.data),
  } as const;
  // A new account (the server's must_finish) with a question left: the dancer screens wait behind the questions.
  // Only with the poster questions on: the older set-up does not ask them.
  const must = useMustFinish(flags.dancerSignupPoster && !viewOnly);
  const mustLock = must.left || (must.mustFinish && Boolean(profile.data) && !requiredDone(profile.data));
  const lockedTo = mustLock ? lockedPageTo(pathname, search, trail.here === pathname ? trail.before : trail.here, ticketsOn) : null;
  const incomplete = (ticketsOn && profileIncomplete(viewOnly, read)) || mustLock;
  // Locked tabs: only for a person with no dancer profile to show (view-only, or no_profile).
  // A dancer mid-setup keeps their tabs and sees only the bar.
  // Post-pay teaser (TICKET_TEASER_ENABLED): an ALLOWED person with an unfinished profile gets the four real
  // tabs, each a read-only twin (DancerAppRoutes), so no tab is locked out; the Me tab keeps a small lock mark.
  // Never a view-only person (their onboarding raises area_closed). Flag off = unchanged.
  const teaserNow = teaserState({ teaserFlag: TICKET_TEASER_ENABLED, ticketingFlag: ticketsOn, viewOnly, read });
  const teaser = teaserNow === 'on';
  // Layout C drops the Tickets tab, but a view-only buyer still lives on /app/tickets (their QRs), so they keep it.
  const posterHold = flags.dancerSignupPoster && DANCER_LAYOUT_C_ENABLED && incomplete && !viewOnly;
  const keepTicketsTab = DANCER_LAYOUT_C_ENABLED && ((viewOnly && activeTabFor(pathname) === 'tickets') || posterHold);
  const tabsLocked = mustLock || (ticketsOn && ((!teaser && (viewOnly || noProfile)) || posterHold));
  const askFirst = mustLock ? (path: string) => navigate(questionsHref(path)) : undefined;
  const { focus, notNowTo, bare } = shellChrome(pathname, search, candidate ? profile.data : null, flags.dancerSignupPoster);
  const active = activeTabFor(pathname);
  // dancerSignupPoster: no shell header on focus screens, nor on /app/tickets while the profile is unfinished (tabs stay).
  // The Home load-error screen (poster look) has no header but keeps the bottom tabs (owner 2026-12-17: no Back button in the installed app).
  const homeError = flags.dancerSignupPoster && active === 'home' && profile.isError && !noProfile;
  const hideHeader = bare || homeError || (flags.dancerSignupPoster && incomplete && active === 'tickets');
  // Party chat is full-screen: no site header, no tabs (the screen draws its own Back to Nights). So is the sign-in photo ask.
  const chatFocus = isPartyChatPath(pathname) || (flags.signinPhotoAsk && photoAskKind(pathname, search) !== null);
  const guardRef = useRef<LeaveGuard | null>(null);
  // Held ratings go out once the profile is finished (switch off = does nothing).
  useSendHeldRatings();
  // Gig Poster look (S1): flag OFF loads nothing; ON adds the one font link.
  useEffect(() => {
    if (GIG_POSTER_ENABLED) loadGigPosterFonts();
  }, []);
  const typeLabel = !focus && (
    <span className="da-type-label" data-testid="dancer-app-type-label">
      Dancer
    </span>
  );
  return (
    <EmberWorld data-profile="dancer" className="dancer-app" data-testid="dancer-app-shell" data-chrome={focus ? 'focus' : chatFocus ? 'chat' : 'full'} data-look={GIG_POSTER_ENABLED ? 'poster' : undefined} data-edit-finish={editFinishFlag.on ? 'on' : undefined}>
      <LeaveGuardProvider guardRef={guardRef}>
      <ProfileSheetProvider incomplete={incomplete} viewOnly={viewOnly} person={profile.data ?? null}>
      {!chatFocus && !hideHeader && (
      <header className="da-header" data-testid="dancer-app-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          {GIG_POSTER_ENABLED ? (
            <Link
              to="/"
              onClick={(e) => {
                if (guardRef.current && !guardRef.current('/')) e.preventDefault();
              }}
              className="gp-site"
              data-testid="site-home-link"
              aria-label="Bachata Calendar home"
            >
              <svg className="gp-cal" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 3v4M16 3v4M3 10h18" /></svg>
              <svg className="gp-ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>
            </Link>
          ) : (
            <SiteHomeLink onBeforeLeave={() => (guardRef.current ? guardRef.current('/') : true)} />
          )}
          {!GIG_POSTER_ENABLED && typeLabel}
        </div>
        {focus ? (
          <Link to={notNowTo} className="da-tap da-not-now" data-testid="dancer-app-not-now">
            {FOCUS_NOT_NOW_LABEL}
          </Link>
        ) : (
          <div
            style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}
            // Review S1: the shared switcher's rows (portalled, but React events still reach here) go
            // through the same leave guard. Only preventDefault: the row's own onClick still closes the
            // switcher, and react-router's Link skips navigating once the default is prevented.
            onClickCapture={(e) => {
              const href = e.target instanceof Element ? e.target.closest('a[href]')?.getAttribute('href') : null;
              if (href && guardRef.current && !guardRef.current(href)) e.preventDefault();
            }}
          >
            {/* A fragment fallback: ErrorBoundary treats a falsy one as "show the default error card". */}
            {DANCER_BELL_ENABLED && (
              <ErrorBoundary fallback={<></>}>
                <Suspense fallback={null}>
                  <DancerBell />
                </Suspense>
              </ErrorBoundary>
            )}
            {GIG_POSTER_ENABLED && typeLabel}
            <ErrorBoundary fallback={<></>}>
              <Suspense fallback={null}>
                <SwitcherGate />
              </Suspense>
            </ErrorBoundary>
          </div>
        )}
      </header>
      )}
      <div
        className="da-content"
        data-testid="dancer-app-content"
        style={focus ? { paddingBottom: 'calc(env(safe-area-inset-bottom) + 16px)' } : undefined}
      >
        <TeaserContext.Provider value={teaserNow}>
          {lockedTo ? <Navigate to={lockedTo} replace /> : <Outlet />}
        </TeaserContext.Provider>
      </div>
      {!focus && !chatFocus && posterHold && active === 'tickets' && (
        <nav className="dt-ptabs" aria-label="Dancer app" data-testid="dancer-app-tabs">
          {shellTabs(ticketsOn && !teaser, DANCER_LAYOUT_C_ENABLED, keepTicketsTab).map((tab) => <PosterTab key={tab.id} tab={tab} isActive={active === tab.id} askFirst={askFirst} />)}
        </nav>
      )}
      {!focus && !chatFocus && !(posterHold && active === 'tickets') && (
        <PosterStrip>
        <nav
          className={GIG_POSTER_ENABLED ? 'gp-bb' : ticketsOn && !teaser && !DANCER_LAYOUT_C_ENABLED ? 'da-tabs dt-tabs-5' : 'da-tabs'}
          // Layout C: three tabs, so three columns (the sheet's default grid is four).
          style={DANCER_LAYOUT_C_ENABLED && !GIG_POSTER_ENABLED ? { gridTemplateColumns: `repeat(${keepTicketsTab ? 4 : 3}, 1fr)` } : undefined}
          aria-label="Dancer app"
          data-testid="dancer-app-tabs"
        >
          {shellTabs(ticketsOn && !teaser, DANCER_LAYOUT_C_ENABLED, keepTicketsTab).map((tab) => (
            <ShellTab key={tab.id} tab={tab} isActive={active === tab.id} locked={tabsLocked && tab.id !== 'tickets'} marked={teaser && !posterHold && tab.id === 'me'} guardRef={guardRef} askFirst={askFirst} />
          ))}
        </nav>
        </PosterStrip>
      )}
      <ShellToast />
      </ProfileSheetProvider>
      </LeaveGuardProvider>
    </EmberWorld>
  );
};

/**
 * One bottom tab. Locked (Option A: unfinished profile, ticketing on) = the lock mark, and the
 * tap opens the "What are you?" sheet instead of the screen, so it is never a dead control.
 */
const ShellTab = ({ tab, isActive, locked, marked = false, guardRef, askFirst }: { tab: DancerTab; isActive: boolean; locked: boolean; marked?: boolean; guardRef: { current: LeaveGuard | null }; askFirst?: (path: string) => void }) => {
  const sheet = useProfileSheet();
  // A new account goes straight to its first question, not to "What are you?".
  const open = askFirst ?? sheet.openTab;
  const Icon = TAB_ICON[tab.id];
  const poster = GIG_POSTER_ENABLED;
  if (locked) {
    return (
      <button
        type="button"
        className="da-tap da-tab dt-tab-locked"
        onClick={() => open(tab.path)}
        aria-label={`${tab.label}, locked: finish your profile to unlock`}
        data-testid={`dancer-app-tab-${tab.id}`}
        data-locked="true"
      >
        {!poster && (
          <span className="dt-tab-icon">
            <Icon aria-hidden="true" style={{ width: 20, height: 20 }} />
            <Lock aria-hidden="true" className="dt-tab-lock" style={{ width: 11, height: 11 }} />
          </span>
        )}
        {/* Poster look: the same padlock as the tab words on the Tickets screen (PosterTab below). */}
        <span>{tab.label}{poster && <span className="pn-lock" aria-hidden="true"> {'\u{1F512}'}</span>}</span>
      </button>
    );
  }
  return (
    <Link
      to={tab.path}
      className="da-tap da-tab"
      onClick={(e) => {
        if (guardRef.current && !guardRef.current(tab.path)) e.preventDefault();
      }}
      aria-current={isActive ? 'page' : undefined}
      data-testid={`dancer-app-tab-${tab.id}`}
    >
      {!poster && <Icon aria-hidden="true" style={{ width: 20, height: 20 }} />}
      {marked && !poster && <Lock aria-hidden="true" className="tz-tab-lock" style={{ width: 11, height: 11 }} />}
      <span>{tab.label}</span>
    </Link>
  );
};

/**
 * Sign-up poster, unfinished profile on /app/tickets: the four plain tab words from the approved
 * screen. The open tab is bold; every other one is locked and opens the same "What are you?" sheet.
 * Spans with role="link" (not links): the approved screen has words, not buttons.
 */
const PosterTab = ({ tab, isActive, askFirst }: { tab: DancerTab; isActive: boolean; askFirst?: (path: string) => void }) => {
  const sheet = useProfileSheet();
  const open = askFirst ?? sheet.openTab;
  if (isActive) return <b aria-current="page" data-testid={`dancer-app-tab-${tab.id}`}>{tab.label}</b>;
  return (
    <span
      role="link"
      tabIndex={0}
      aria-label={`${tab.label}, locked: finish your profile to unlock`}
      data-testid={`dancer-app-tab-${tab.id}`}
      data-locked="true"
      onClick={() => open(tab.path)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(tab.path); } }}
    >
      {tab.label} {'\u{1F512}'}
    </span>
  );
};

/** Flag ON: the torn poster strip wraps the nav. Flag OFF: no wrapper, the nav renders as today. */
const PosterStrip = ({ children }: { children: ReactNode }) =>
  GIG_POSTER_ENABLED ? <div className="gp-bbw">{children}</div> : <>{children}</>;

export default DancerAppShell;
