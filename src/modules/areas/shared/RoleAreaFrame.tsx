import { Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import { ArrowUpRight, Calendar, ChevronLeft } from 'lucide-react';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useAuth } from '@/hooks/useAuth';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { DANCER_BELL_ENABLED } from '@/modules/dancer-app/shell/bellFlag';
import { GIG_POSTER_ENABLED, loadGigPosterFonts } from '@/modules/dancer-app/shell/gigPosterFlag';
import { loadEmberFont } from '@/modules/organiser/ui';
import type { SwitcherWhere } from '@/lib/accountRouting';
import type { Area } from './look/areas';
import { GuardedLink } from './GuardedLink';
import { useRegisterLeaveAsk } from './leaveGuard';
import { Go, Quiet, Sheet } from './look/parts';
import './look/teacherArea.css';
import { useAreaLeaveBlocker } from './useAreaLeaveBlocker';

// Lazy, each behind its own error boundary: if the bell or the Switch pill does not load, the bar still works.
const DancerBell = lazyWithRetry(() => import('@/modules/dancer-app/shell/DancerBell'));
const ProfileSwitcher = lazyWithRetry(() => import('@/components/account/profiles/ProfileSwitcher'));
// The cream bar's styles belong to the dancer shell, the only importer of the dancer theme: its chunk is loaded
// first, and brings them.
const DancerBar = lazyWithRetry(() => import('@/modules/dancer-app/shell/DancerAppShell').then(() => ({ default: PlainDancerBar })));

const whereOf = (role: Area): SwitcherWhere => (role === 'organiser' ? { area: 'organiser', organiserId: null } : { area: role });

const Holder = () => <span style={{ display: 'inline-block', height: 44, width: 44, flex: 'none' }} aria-hidden="true" />;

export interface RoleAreaFrameProps {
  role: Area;
  /** The screen, headings included: the frame draws the area bar and nothing else. */
  children: ReactNode;
  testId?: string;
  /** A screen one step in: the bar is Back and the screen's name, nothing else. */
  back?: { title: string; onBack: () => void };
  /** area = the calendar link, bell and Switch pill. site = the calendar link by name and the bell. none = the screen's own Back is the way out. */
  bar?: 'area' | 'site' | 'none';
}

/**
 * The dancer area's cream bar outside the dancer shell (Your areas reached from the dancer area): the same parts,
 * order and classes as the header in DancerAppShell, with the drawn Switch button.
 */
function PlainDancerBar({ bell, switcher }: { bell: ReactNode; switcher: ReactNode }) {
  useEffect(() => { if (GIG_POSTER_ENABLED) loadGigPosterFonts(); }, []);
  return (
    <div data-profile="dancer" data-look={GIG_POSTER_ENABLED ? 'poster' : undefined} className="dancer-app" style={{ minHeight: 0 }} data-testid="area-bar">
      <header className="da-header" style={{ position: 'static' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <GuardedLink to="/" className="gp-site" data-testid="site-home-link" aria-label="Bachata Calendar home">
            <svg className="gp-cal" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 3v4M16 3v4M3 10h18" /></svg>
            <svg className="gp-ar" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>
          </GuardedLink>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          {bell}
          <span className="da-type-label">Dancer</span>
          {switcher}
        </div>
      </header>
    </div>
  );
}

/**
 * The teacher and DJ area page frame, as the drawing: the pale look, the area bar (calendar link, bell, Switch pill)
 * and the "Discard changes?" sheet every way out of an unsaved form goes through. The site header is off on these paths
 * (isRoleAreaPath in AppChrome); the site footer stays below. Other areas pages keep AreaFrame.
 */
export function RoleAreaFrame({ role, children, testId, back, bar = 'area' }: RoleAreaFrameProps) {
  const { user } = useAuth();
  const signedIn = Boolean(user && !user.is_anonymous);
  const [pending, setPending] = useState<(() => void) | null>(null);
  const ask = useCallback((go: () => void) => setPending(() => go), []);
  useRegisterLeaveAsk(ask);
  // Back/Forward, footer links, bell and switcher rows: the router blocker asks with the same sheet.
  const blocker = useAreaLeaveBlocker();
  const blocked = blocker.state === 'blocked';
  useEffect(() => { loadEmberFont(); }, []);

  const keep = () => {
    setPending(null);
    if (blocked) blocker.reset?.();
  };
  const discard = () => {
    if (blocked) {
      blocker.proceed?.();
      return;
    }
    const go = pending;
    setPending(null);
    go?.();
  };

  const bell = DANCER_BELL_ENABLED && signedIn ? (
    <ErrorBoundary fallback={<></>}>
      <Suspense fallback={<Holder />}>
        {role === 'dancer' ? <DancerBell /> : <div data-profile="dancer" className="dancer-app th-bell"><DancerBell /></div>}
      </Suspense>
    </ErrorBoundary>
  ) : null;
  const switcher = signedIn ? (
    <ErrorBoundary fallback={<></>}>
      <Suspense fallback={<Holder />}>
        <ProfileSwitcher where={whereOf(role)} pill={role !== 'dancer'} />
      </Suspense>
    </ErrorBoundary>
  ) : null;

  const page = (
    <div className="th" data-look="pale" data-role={role} data-testid={role === 'dancer' ? undefined : testId}>
      {role !== 'dancer' && bar === 'site' ? (
        <header className="te-topbar" data-testid="area-bar">
          <GuardedLink to="/" className="te-site" data-testid="site-home-link"><Calendar size={18} aria-hidden="true" />Bachata Calendar</GuardedLink>
          {bell}
        </header>
      ) : null}
      {role === 'dancer' || bar !== 'area' ? null : (
        <header className="th-bar" data-testid="area-bar">
          {back ? (
            <div className="th-bar-in">
              <button type="button" className="th3-back" onClick={back.onBack} aria-label="Back" data-testid="area-back"><ChevronLeft size={22} aria-hidden="true" /></button>
              <h1 className="th3-title">{back.title}</h1>
            </div>
          ) : (
            <div className="th-bar-in">
              {role === 'teacher' || role === 'dj' ? (
                <GuardedLink to="/" className="th3-calchip" aria-label="Bachata Calendar" data-testid="site-home-link">
                  <Calendar size={18} aria-hidden="true" />Calendar
                </GuardedLink>
              ) : (
                <GuardedLink to="/" className="th-home" aria-label="Bachata Calendar" data-testid="site-home-link">
                  <Calendar size={22} aria-hidden="true" />
                  <ArrowUpRight size={14} aria-hidden="true" />
                </GuardedLink>
              )}
              <span className="th-grow" />
              {bell}
              {switcher}
            </div>
          )}
        </header>
      )}
      {children}
      {pending !== null || blocked ? (
        <Sheet title="Discard changes?" sub="What you changed is not saved yet. If you leave now, it is lost." onClose={keep} testid="discard-sheet" role={role}>
          <Go onClick={keep} testid="discard-keep">Keep editing</Go>
          <Quiet danger onClick={discard} testid="discard-leave">Discard</Quiet>
        </Sheet>
      ) : null}
    </div>
  );
  // From the dancer area the bar is the dancer's own cream one, outside the pale look.
  if (role !== 'dancer') return page;
  const noBar = <div style={{ height: 52 }} aria-hidden="true" />;
  return (
    <div data-testid={testId}>
      <ErrorBoundary fallback={noBar}>
        <Suspense fallback={noBar}><DancerBar bell={bell} switcher={switcher} /></Suspense>
      </ErrorBoundary>
      {page}
    </div>
  );
}
