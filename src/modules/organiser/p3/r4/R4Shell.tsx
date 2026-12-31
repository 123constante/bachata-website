import { Suspense, createContext, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { Calendar, ArrowUpRight } from 'lucide-react';
import { GuardedLink } from '@/modules/areas/shared/GuardedLink';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useP3Home } from '@/modules/organiser/p3/data/useP3Data';
import { usePageScope } from '@/modules/organiser/p3/screens/PageScope';
import { GateHost } from '@/modules/organiser/p3/onboarding/GateHost';
import { switchBadgeOf } from '@/modules/organiser/p3/model/strip';
import { isPushed } from '@/modules/organiser/p3/shell/pushed';
import { isEditorSearch } from '@/modules/organiser/p3/shell/paths';
import { P3_BASE, P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { EventChoiceProvider } from '@/modules/organiser/p3/r4/EventChoice';
import { R4ResendReady } from '@/modules/organiser/p3/r4/R4HomeBell';
import { R4_EXIT_TO, R4_TAB_WORD, r4TabsFor, type R4Tab } from '@/modules/organiser/p3/r4/r4Model';
import '@/modules/organiser/p3/theme';
import { flags } from '@/lib/featureFlags';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { NoSignalBanner, useOnline } from '@/modules/organiser/ui/StateKit';

// Dashboard switch (flag dashboardSwitchR4): the top-right Switch profile sheet, in its own lazy chunk.
const ProfileSwitcher = lazyWithRetry(() => import('@/components/account/profiles/ProfileSwitcher'));

/** Flag organiserMatchCreatePicker: the create page picker tells the shell to draw no exit bar and no bottom nav. */
export const R4PickerCtx = createContext<Dispatch<SetStateAction<boolean>> | null>(null);

const R4_EXIT_WORD = 'Back to bachatacalendar.co.uk';

const TICKETS = `${P3_BASE}/tickets`;
const R4_PATHS: Record<R4Tab, string> = { events: P3_PATHS.home, money: P3_PATHS.money, more: P3_PATHS.you };

/** Which tab a path belongs to: Money owns refunds and one event's money (the tickets screen), More everything under You, Events the rest. */
export function r4TabOf(pathname: string): R4Tab {
  if ([P3_PATHS.money, P3_PATHS.refunds, TICKETS].some((p) => pathname.startsWith(p))) return 'money';
  if (pathname.startsWith(P3_PATHS.you)) return 'more';
  return 'events';
}

const OWN_TITLE: readonly string[] = [P3_PATHS.home, P3_PATHS.money, P3_PATHS.refunds, P3_PATHS.you, P3_PATHS.youTeam, P3_PATHS.youTeamAdd];
/** The new screens (the three tabs, Refunds, Team, one event, a draft) draw their own title: no exit bar, no page header. */
function ownTitle(pathname: string, search: string): boolean {
  const p = pathname.replace(/\/$/, '');
  if (OWN_TITLE.includes(p)) return true;
  if (new RegExp(`^${P3_PATHS.events}/[^/]+/draft$`).test(p)) return true;
  return new RegExp(`^${P3_PATHS.events}/[^/]+$`).test(p) && !isEditorSearch(search);
}

const ICON: Record<R4Tab, ReactNode> = {
  events: (<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18" /><path d="M8 3v4" /><path d="M16 3v4" /></>),
  money: (<><circle cx="12" cy="12" r="9" /><path d="M15 9a3 3 0 0 0-5 2v5h6" /><path d="M8 13h5" /></>),
  more: (<><circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" /></>),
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


/** Organiser Round 4 (flag organiserR4): the frame, header and the Events / Money / More bar. */
export function R4Shell() {
  const { pathname, search } = useLocation();
  const tab = r4TabOf(pathname);
  const [picker, setPicker] = useState(false);
  // Flag organiserMatchStates: one no-signal banner for every R4 screen (hook always called).
  const online = useOnline();
  const bare = flags.organiserMatchCreatePicker && picker;
  const own = ownTitle(pathname, search);
  // Flag organiserMatchEventPage: today's editor has its own back link and bottom buttons: no exit bar, no bar.
  const matchEditor = flags.organiserMatchEventPage && isEditorSearch(search) && new RegExp(`^${P3_PATHS.events}/[^/]+/?$`).test(pathname);
  const onEvents = pathname.replace(/\/$/, '') === P3_PATHS.home;
  // Compare is a pushed surface under P3 / V2; under R4 it is drawn in the frame (board R4Compare).
  const pushed = isPushed(pathname) && !pathname.startsWith(P3_PATHS.youTeam) && pathname !== P3_PATHS.compare && !own;
  return (
    <div className={own ? 'p3-theme p3-frame r4-look wk-shell oa-shell' : 'p3-theme p3-frame r4-look wk-shell'} data-theme="light" data-testid="r4-shell">
      <EventChoiceProvider>
        <R4PickerCtx.Provider value={setPicker}>
        {flags.organiserMatchStates && !online && <div className="r4-nosignal" data-testid="r4-nosignal"><NoSignalBanner /></div>}
        {!bare && !own && !matchEditor && (
        <div className="r4-exit">
          <a href={R4_EXIT_TO} className="r4-exit-link" data-testid="r4-back"><R4Chevron dir="left" />{R4_EXIT_WORD}</a>
        </div>
        )}
        {pushed ? <Outlet /> : (
          <>
            {!own && <R4Header />}
            <main className="r4-main p3-main"><Outlet /></main>
          </>
        )}
        {/* Outside the provider: a Resend reply kept while on a pushed page shows on return to Events, never over a form. */}
        <R4ResendReady on={onEvents} />
        {!bare && !matchEditor && <MainNav tab={tab} />}
        </R4PickerCtx.Provider>
        <GateHost />
      </EventChoiceProvider>
    </div>
  );
}

/** Events / Money / More. Money is drawn only for the chosen page's owner. */
function MainNav({ tab }: { tab: R4Tab }) {
  const role = usePageScope().selected?.role;
  return (
    <nav className="r4-tabs r4-tabs-you" aria-label="Main">
      {r4TabsFor(role).map((t) => (
        <Link key={t} to={R4_PATHS[t]} className="r4-tab" data-tab={t} aria-current={t === tab ? 'page' : undefined}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">{ICON[t]}</svg>
          {R4_TAB_WORD[t]}
        </Link>
      ))}
    </nav>
  );
}
