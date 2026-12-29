import { Suspense, useCallback, useEffect, useState, type ReactNode } from 'react';
import { ArrowUpRight, Calendar } from 'lucide-react';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useAuth } from '@/hooks/useAuth';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { DANCER_BELL_ENABLED } from '@/modules/dancer-app/shell/bellFlag';
import { loadEmberFont } from '@/modules/organiser/ui';
import type { SwitcherWhere } from '@/lib/accountRouting';
import type { Area } from './look/areas';
import { DancerBar } from './DancerBar';
import { GuardedLink } from './GuardedLink';
import { useRegisterLeaveAsk } from './leaveGuard';
import { Go, Quiet, Sheet } from './look/parts';
import './look/teacherArea.css';
import { useAreaLeaveBlocker } from './useAreaLeaveBlocker';

// Lazy, each behind its own error boundary: if the bell or the Switch pill does not load, the bar still works.
const DancerBell = lazyWithRetry(() => import('@/modules/dancer-app/shell/DancerBell'));
const ProfileSwitcher = lazyWithRetry(() => import('@/components/account/profiles/ProfileSwitcher'));

const whereOf = (role: Area): SwitcherWhere => (role === 'organiser' ? { area: 'organiser', organiserId: null } : { area: role });

const Holder = () => <span style={{ display: 'inline-block', height: 44, width: 44, flex: 'none' }} aria-hidden="true" />;

export interface RoleAreaFrameProps {
  role: Area;
  /** The screen, headings included: the frame draws the area bar and nothing else. */
  children: ReactNode;
  testId?: string;
}

/**
 * The teacher and DJ area page frame, as the drawing: the pale look, the area bar (calendar link, bell, Switch pill)
 * and the "Discard changes?" sheet every way out of an unsaved form goes through. The site header is off on these paths
 * (isRoleAreaPath in AppChrome); the site footer stays below. Other areas pages keep AreaFrame.
 */
export function RoleAreaFrame({ role, children, testId }: RoleAreaFrameProps) {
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
      {role === 'dancer' ? null : (
        <header className="th-bar" data-testid="area-bar">
          <div className="th-bar-in">
            <GuardedLink to="/" className="th-home" aria-label="Bachata Calendar" data-testid="site-home-link">
              <Calendar size={22} aria-hidden="true" />
              <ArrowUpRight size={14} aria-hidden="true" />
            </GuardedLink>
            <span className="th-grow" />
            {bell}
            {switcher}
          </div>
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
  return role === 'dancer' ? <div data-testid={testId}><DancerBar bell={bell} switcher={switcher} />{page}</div> : page;
}
