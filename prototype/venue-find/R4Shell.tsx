import { Suspense, createContext, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { Calendar, ArrowUpRight } from 'lucide-react';
import { GuardedLink } from '@/modules/areas/shared/GuardedLink';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useP3Home } from '@/modules/organiser/p3/data/useP3Data';
import { usePageScope } from '@/modules/organiser/p3/screens/PageScope';
import { GateHost } from '@/modules/organiser/p3/onboarding/GateHost';
import { switchBadgeOf } from '@/modules/organiser/p3/model/strip';
import { isPushed } from '@/modules/organiser/p3/shell/pushed';
import { P3_BASE, P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { EventChoiceProvider } from '@/modules/organiser/p3/r4/EventChoice';
import { R4HomeTopBar, R4JobsProvider, R4ResendReady, r4HomeBellOn } from '@/modules/organiser/p3/r4/R4HomeBell';
import { R4_TABS, R4_TAB_WORD, R4_TABS_YOU, R4_TAB_WORD_YOU, type R4Tab, type R4TabYou } from '@/modules/organiser/p3/r4/r4Model';
import '@/modules/organiser/p3/theme/p3.css';
import '@/modules/organiser/p3/r4/r4.css';
import { flags } from '@/lib/featureFlags';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { NoSignalBanner, useOnline } from '@/modules/organiser/ui/StateKit';

// Dashboard switch (flag dashboardSwitchR4): the top-right Switch profile sheet, in its own lazy chunk.
const ProfileSwitcher = lazyWithRetry(() => import('@/components/account/profiles/ProfileSwitcher'));

/** Flag organiserMatchCreatePicker: the create page picker tells the shell to draw no exit bar and no bottom nav. */
export const R4PickerCtx = createContext<Dispatch<SetStateAction<boolean>> | null>(null);

const R4_EXIT_TO = 'https://bachatacalendar.co.uk';
const R4_EXIT_WORD = 'Back to bachatacalendar.co.uk';

const R4_PATHS: Record<R4Tab, string> = { home: P3_PATHS.home, events: P3_PATHS.events, tickets: `${P3_BASE}/tickets`, team: P3_PATHS.youTeam };
const R4_PATHS_YOU: Record<R4TabYou, string> = { home: P3_PATHS.home, events: P3_PATHS.events, tickets: `${P3_BASE}/tickets`, you: P3_PATHS.you };

/** Which tab a path belongs to: Team owns the team pushes, Events owns one event's screens. */
export function r4TabOf(pathname: string): R4Tab | 'you' {
  // Flag organiserLookYou: every path under the You hub lights You (hub, team, switch, add, account, page).
  if (flags.organiserLookYou && pathname.startsWith(P3_PATHS.you)) return 'you';
  if (pathname.startsWith(R4_PATHS.team)) return 'team';
  if (pathname.startsWith(R4_PATHS.tickets)) return 'tickets';
  if (pathname.startsWith(R4_PATHS.events) || pathname.startsWith(`${P3_BASE}/create`)) return 'events';
  return 'home';
}

const ICON: Record<R4Tab | 'you', ReactNode> = {
  you: (<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>),
  home: (<><path d="M3 11 12 3l9 8" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></>),
  events: (<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18" /><path d="M8 3v4" /><path d="M16 3v4" /></>),
  tickets: (<><path d="M3 9V6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v3a3 3 0 0 0 0 6v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a3 3 0 0 0 0-6Z" /><path d="M14 5v14" strokeDasharray="2 3" /></>),
  team: (<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8" /><path d="M18 14.3a6.5 6.5 0 0 1 3.5 5.7" /></>),
};

export function R4Chevron({ dir = 'right' }: { dir?: 'right' | 'left' | 'down' }) {
  const d = dir === 'left' ? 'm15 6-6 6 6 6' : dir === 'down' ? 'm6 9 6 6 6-6' : 'm9 6 6 6-6 6';
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
}

/** The 48px header: the open page (tap to switch) and the To do count from the other pages. */
function R4Header() {
  const scope = usePageScope();
  const home = useP3Home();
  const pageId = scope.pageId ?? null;
  const badge = switchBadgeOf(home.data, pageId);
  const to = pageId ? `${P3_PATHS.youSwitch}?o=${encodeURIComponent(pageId)}` : P3_PATHS.youSwitch;
  const name = scope.selected?.name ?? '';
  if (flags.switchPillV2 && flags.switchSheetV2 && flags.dashboardSwitchR4) {
    // Flag switchPillV2: calendar link, role word, To do count, role-colour Switch pill. No page name, no bell.
    // Weekly look (owner click 2026-12-23, "Redraw it in the new look"): the same bar as Home's
    // (R4HomeTopBar), drawn by the same classes, so every organiser screen has one top bar: calendar
    // link and role word on the left, To do count and Switch on the right. Its look: week.css (.wk-shell).
    return (
      <header className="r4hb-hdr" data-testid="r4-header">
        <GuardedLink to="/" data-testid="site-home-link" aria-label="Bachata Calendar" className="r4hb-cal">
          <Calendar aria-hidden="true" style={{ width: 26, height: 26 }} strokeWidth={2} />
          <ArrowUpRight aria-hidden="true" style={{ width: 12, height: 12 }} strokeWidth={2} />
        </GuardedLink>
        <span className="r4hb-role" data-testid="r4-role-word">Organiser</span>
        <span className="r4hb-sp" />
        {badge > 0 && (
          <Link to={to} className="r4-todo" data-testid="r4-todo">
            To do<span className="r4-badge" aria-label={`${badge} waiting`}>{badge}</span>
          </Link>
        )}
        <ErrorBoundary fallback={<></>}>
          <Suspense fallback={<span style={{ height: 44, width: 44 }} aria-hidden="true" />}>
            <ProfileSwitcher where={{ area: 'organiser', organiserId: pageId }} pill />
          </Suspense>
        </ErrorBoundary>
      </header>
    );
  }
  return (
    <header className="r4-header" data-testid="r4-header">
      <Link to={to} className="r4-page" data-testid="r4-switch" aria-label={name ? `Switch page, now showing ${name}` : 'Switch page'}>
        <span className="r4-page-name">{scope.loading ? '' : name || 'Your page'}</span>
        <span className="r4-mut"><R4Chevron dir="down" /></span>
      </Link>
      {flags.dashboardSwitchR4 ? (
        <span className="flex flex-none items-center">
          {badge > 0 && (
            <Link to={to} className="r4-todo" data-testid="r4-todo">
              To do<span className="r4-badge" aria-label={`${badge} waiting`}>{badge}</span>
            </Link>
          )}
          <ErrorBoundary fallback={<></>}>
            <Suspense fallback={<span className="h-[44px] w-[44px]" aria-hidden="true" />}>
              <ProfileSwitcher where={{ area: 'organiser', organiserId: pageId }} />
            </Suspense>
          </ErrorBoundary>
        </span>
      ) : badge > 0 && (
        <Link to={to} className="r4-todo" data-testid="r4-todo">
          To do<span className="r4-badge" aria-label={`${badge} waiting`}>{badge}</span>
        </Link>
      )}
    </header>
  );
}

/** Organiser Round 4 (flag organiserR4): white + orange frame, exit bar, header, Home / Events / Tickets / Team. */
export function R4Shell() {
  const { pathname } = useLocation();
  const tab = r4TabOf(pathname);
  const [picker, setPicker] = useState(false);
  // Flag organiserMatchStates: one no-signal banner for every R4 screen (hook always called).
  const online = useOnline();
  const bare = flags.organiserMatchCreatePicker && picker;
  // Flag organiserMatchHome: the Home tab draws its own title, no grey exit bar and no page-switch header (the mockup frames have none).
  const matchHome = flags.organiserMatchHome && flags.organiserHomeV2 && tab === 'home' && pathname === P3_PATHS.home;
  // Flag organiserMatchMyEvents (needs organiserLookEvents): the Events tab draws its own title, no exit bar and no page-switch header.
  const matchEvents = flags.organiserMatchMyEvents && flags.organiserLookEvents && pathname === P3_PATHS.events;
  // Flag organiserMatchEventPage: the single event page (/events/:id, not its dates or door) has its own "My events" link and bottom buttons: no exit bar, no tabs.
  const matchEvent = flags.organiserMatchEventPage && new RegExp(`^${P3_PATHS.events}/[^/]+/?$`).test(pathname);
  const youTabs = flags.organiserLookYou;
  const tabList: readonly (R4Tab | R4TabYou)[] = youTabs ? R4_TABS_YOU : R4_TABS;
  // Compare is a pushed surface under P3 / V2; under R4 it is drawn in the frame (board R4Compare).
  const pushed = isPushed(pathname) && !pathname.startsWith(R4_PATHS.team) && pathname !== P3_PATHS.compare;
  return (
    <div className={(matchHome || matchEvents) ? 'p3-theme p3-frame r4-look r4-mh wk-shell' : 'p3-theme p3-frame r4-look wk-shell'} data-theme="light" data-testid="r4-shell">
      <EventChoiceProvider>
        <R4PickerCtx.Provider value={setPicker}>
        {flags.organiserMatchStates && !online && <div className="r4-nosignal" data-testid="r4-nosignal"><NoSignalBanner /></div>}
        {!bare && !matchHome && !matchEvents && !matchEvent && (
        <div className="r4-exit">
          <a href={R4_EXIT_TO} className="r4-exit-link" data-testid="r4-back"><R4Chevron dir="left" />{R4_EXIT_WORD}</a>
        </div>
        )}
        {/* One jobs list for Home (home-simple A2): the provider stays mounted; it reads only on match Home with the bell. */}
        <R4JobsProvider on={matchHome && !pushed && r4HomeBellOn()}>
        {pushed ? <Outlet /> : (
          <>
            {!matchHome && !matchEvents && <R4Header />}
            {/* Design 2 (home-simple job A): Home gets its own top bar with the jobs bell; every other tab keeps R4Header. */}
            {matchHome && r4HomeBellOn() && <R4HomeTopBar />}
            <main className="r4-main p3-main"><Outlet /></main>
          </>
        )}
        </R4JobsProvider>
        {/* Outside the provider: a Resend reply kept while on a pushed page shows on return to Home, never over a form. */}
        <R4ResendReady on={matchHome && !pushed} />
        {!bare && !matchEvent && (
        <nav className={(youTabs || matchHome || matchEvents) ? ((matchHome || matchEvents) ? 'r4-tabs r4-tabs-you r4-tabs-mh' : 'r4-tabs r4-tabs-you') : 'r4-tabs'} aria-label="Main">
          {tabList.map((t) => (
            <Link key={t} to={t === 'you' ? R4_PATHS_YOU.you : R4_PATHS[t as R4Tab]} className="r4-tab" data-tab={t} aria-current={t === tab ? 'page' : undefined}>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">{ICON[t]}</svg>
              {t === 'you' ? R4_TAB_WORD_YOU.you : R4_TAB_WORD[t as R4Tab]}
            </Link>
          ))}
        </nav>
        )}
        </R4PickerCtx.Provider>
        <GateHost />
      </EventChoiceProvider>
    </div>
  );
}
