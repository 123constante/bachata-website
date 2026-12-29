import { Suspense, useCallback, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowUpRight, Calendar, ChevronLeft } from 'lucide-react';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { flags } from '@/lib/featureFlags';
import { isBackToMePath } from '@/lib/accountRouting';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { EmberWorld } from '@/modules/organiser/ui';
import '@/modules/organiser/theme.css';
import { DiscardSheet } from './DiscardSheet';
import { GuardedLink } from './GuardedLink';
import { useRegisterLeaveAsk } from './leaveGuard';
import { SiteHomeLink } from './SiteHomeLink';
import { PAGE_TITLE } from './typeScale';
import { useAreaLeaveBlocker } from './useAreaLeaveBlocker';

// Flag switchPillAreas: the Switch sheet, in its own lazy chunk.
const ProfileSwitcher = lazyWithRetry(() => import('@/components/account/profiles/ProfileSwitcher'));
const BackToMe = lazyWithRetry(() => import('@/components/account/BackToMe'));
const ROLE_WORD = { teacher: 'Teacher', dj: 'DJ' } as const;
const ROLE_COLOUR = { teacher: '#7a45c8', dj: '#b3306a' } as const;

export interface AreaFrameProps {
  title: ReactNode;
  back?: { to: string; label: string };
  children: ReactNode;
  testId?: string;
  /** Teacher or DJ area: with flags switchPillAreas and switchSheetV2 the header becomes the white bar with the Switch pill. */
  pillRole?: 'teacher' | 'dj';
}

/** Person-area page frame: the Ember look, the site home link, a back link and one phone-width column. */
export function AreaFrame({ title, back, children, testId, pillRole }: AreaFrameProps) {
  const [pending, setPending] = useState<(() => void) | null>(null);
  const ask = useCallback((go: () => void) => setPending(() => go), []);
  useRegisterLeaveAsk(ask);
  // Back/Forward, header links, switcher rows: the router blocker asks with the same sheet (B4).
  const blocker = useAreaLeaveBlocker();
  const blocked = blocker.state === 'blocked';
  const { pathname } = useLocation();
  const bar = Boolean(pillRole && flags.switchPillAreas && flags.switchSheetV2);
  const backLink = back ? (
    <GuardedLink to={back.to} data-testid="area-back" className="flex h-[44px] w-fit min-w-[44px] items-center gap-[2px] rounded-[12px] px-[8px] text-[15px] font-semibold text-[var(--gold-fg)]">
              <ChevronLeft aria-hidden="true" className="h-[20px] w-[20px]" />
              {back.label}
            </GuardedLink>
  ) : null;
  return (
    <EmberWorld data-testid={testId} className="org-theme min-h-[100dvh]">
      {bar && pillRole ? (
        <header style={{ background: '#ffffff', paddingTop: 'env(safe-area-inset-top)', colorScheme: 'light' }}>
          <div data-testid="area-bar" style={{ background: '#ffffff', borderBottom: '2px solid #17161a' }}>
          <div
            data-testid="area-bar-inner"
            className="mx-auto max-w-[640px]"
            style={{ height: 62, padding: '0 10px 0 14px', display: 'flex', alignItems: 'center', gap: 10 }}
          >
            <GuardedLink to="/" data-testid="site-home-link" aria-label="Bachata Calendar" className="inline-flex flex-none items-center" style={{ minWidth: 44, minHeight: 44, color: '#17161a' }}>
              <Calendar aria-hidden="true" style={{ width: 26, height: 26 }} strokeWidth={2} />
              <ArrowUpRight aria-hidden="true" style={{ width: 12, height: 12 }} strokeWidth={2.5} />
            </GuardedLink>
            <span style={{ flex: 1 }} />
            <span data-testid="area-role-word" style={{ fontSize: 15, fontWeight: 700, color: '#17161a' }}>{ROLE_WORD[pillRole]}</span>
            <ErrorBoundary fallback={<></>}>
              <Suspense fallback={<span style={{ display: 'inline-block', height: 44, width: 44 }} aria-hidden="true" />}>
                <span className="th" data-role={pillRole}><ProfileSwitcher where={{ area: pillRole }} pill /></span>
              </Suspense>
            </ErrorBoundary>
          </div>
          </div>
          <div style={{ background: '#ffffff', color: '#17161a' }}>
          <div className="mx-auto max-w-[640px]" style={{ padding: '12px 16px 4px' }}>
            {back && (
              <GuardedLink
                to={back.to}
                data-testid="area-back"
                className="inline-flex"
                style={{ height: 44, alignItems: 'center', fontSize: 15, fontWeight: 600, color: ROLE_COLOUR[pillRole], gap: 2, marginLeft: -6 }}
              >
                <ChevronLeft aria-hidden="true" style={{ width: 20, height: 20 }} strokeWidth={2.2} />
                {back.label}
              </GuardedLink>
            )}
            <h1 style={{ fontSize: 28, fontWeight: 800, lineHeight: '34px', letterSpacing: '-0.3px', margin: '0 0 6px', color: '#17161a' }}>{title}</h1>
          </div>
          </div>
        </header>
      ) : (
      <header className="border-b border-[var(--line)] bg-[var(--bg)]" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="mx-auto max-w-[640px] px-[8px] pb-[12px]">
          <SiteHomeLink />
          {flags.dancerBackToMe && isBackToMePath(pathname) ? (
            <Suspense fallback={backLink}><BackToMe fallback={backLink} /></Suspense>
          ) : backLink}
          <h1 className={`px-[8px] ${PAGE_TITLE}`}>{title}</h1>
        </div>
      </header>
      )}
      <div className="mx-auto w-full max-w-[640px] space-y-[16px] px-[16px] py-[16px]" style={{ paddingBottom: 'calc(16px + env(safe-area-inset-bottom))' }}>
        {children}
      </div>
      <DiscardSheet
        open={pending !== null || blocked}
        onKeep={() => {
          setPending(null);
          if (blocked) blocker.reset?.();
        }}
        onDiscard={() => {
          if (blocked) {
            blocker.proceed?.();
            return;
          }
          const go = pending;
          setPending(null);
          go?.();
        }}
      />
    </EmberWorld>
  );
}
