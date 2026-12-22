import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, ArrowUpRight, Bell } from 'lucide-react';
import { GuardedLink } from '@/modules/areas/shared/GuardedLink';
import { flags } from '@/lib/featureFlags';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { lazyWithRetry } from '@/lib/lazyWithRetry';
import { usePageScope } from '../screens/PageScope';
import { InviteReadySheet } from '../v2/ClassInvites';
import { R4JobsCtx, useR4Jobs, useR4JobsShared, useR4Resend, type R4Job, type R4Jobs } from './useR4Jobs';
import './r4HomeMatch.css';

const ProfileSwitcher = lazyWithRetry(() => import('@/components/account/profiles/ProfileSwitcher'));

/** Window event: the hero's "N more jobs under the bell" link opens the bell in the top bar. */
export const R4_BELL_OPEN = 'r4-bell-open';

/** The Design 2 top bar (and so the bell) is drawn on match Home only with all three Switch-pill flags on. */
export const r4HomeBellOn = () => flags.switchPillV2 && flags.switchSheetV2 && flags.dashboardSwitchR4;

/**
 * The ONE useR4Jobs call for organiser Home (review BLOCK on PR 3506): R4Shell mounts it once around the top bar
 * and the screen, so the hero and the bell share one list, one Resend busy state and one InviteReadySheet.
 * `on` false (not Home, or no bell) = no hook, no reads, no context (screens see null). Mounting on Home = the
 * back-from-a-job refresh (useR4Jobs refreshOnMount).
 */
export function R4JobsProvider({ on, children }: { on: boolean; children: ReactNode }) {
  return on ? <R4JobsOn>{children}</R4JobsOn> : <>{children}</>;
}

function R4JobsOn({ children }: { children: ReactNode }) {
  const scope = usePageScope();
  const jobs = useR4Jobs(scope.pageId ?? null, { refreshOnMount: true });
  return <R4JobsCtx.Provider value={jobs}>{children}</R4JobsCtx.Provider>;
}

/**
 * Home Resend's "Send this to X" sheet. R4Shell draws it OUTSIDE the jobs provider, from the kept Resend
 * (useR4Resend), and only on match Home (`on`): a reply that lands on a pushed page or the calendar is kept
 * and shows when Home is next open, never over a form. Keyed by request, so a newer link resets "Copied".
 */
export function R4ResendReady({ on = true }: { on?: boolean }) {
  const r = useR4Resend();
  return on && r.ready ? <InviteReadySheet key={r.ready.seq} ready={r.ready} onClose={r.closeReady} /> : null;
}

/** The bell's dropdown (specs 11 / 12 / 13, error from 27): job rows, empty line, "and N more". */
export function R4BellPanel({ jobs, onGo }: { jobs: R4Jobs; onGo: (it: R4Job) => void }) {
  // A failed read keeps the rows that did load, under the error line.
  const failLine = jobs.failed && (
    <div role="alert" data-testid="r4-bell-error">
      <p className="r4hb-bpe">{jobs.shown.length > 0 ? 'Could not load some jobs.' : 'We could not load your jobs.'}</p>
      <button type="button" className="r4hb-retry" onClick={jobs.retry} data-testid="r4-bell-retry">Try again</button>
    </div>
  );
  const err = jobs.resend.error;
  // A Resend error whose row has left the list (closed invite) still shows.
  const lostErr = err && !jobs.shown.some((it) => it.go === 'resend' && it.id === err.id) && <p className="r4hb-bpe r4hb-err" role="alert" data-testid="r4-bell-resend-error">{err.text}</p>;
  if (jobs.failed && jobs.shown.length === 0) return <div className="r4hb-bp">{failLine}{lostErr}</div>;
  if (jobs.shown.length === 0) return lostErr ? <div className="r4hb-bp">{lostErr}</div> : <div className="r4hb-bp"><p className="r4hb-bpe" data-testid="r4-bell-empty">{jobs.loading ? 'Loading\u2026' : 'Nothing waiting for you.'}</p></div>;
  return (
    <div className="r4hb-bp" data-testid="r4-bell-panel">
      {failLine}
      {lostErr}
      {jobs.shown.map((it) => {
        const busy = it.go === 'resend' && jobs.resend.busyId === it.id;
        return (
          <div key={it.key} className="r4hb-bpr" data-testid="r4-bell-row" data-go={it.go}>
            <div className="r4hb-grow">
              <b className="r4hb-name">{it.title}</b>
              <span className="r4hb-meta">{it.detail}</span>
              {jobs.resend.error?.id === it.id && <span className="r4hb-err" role="alert" data-testid="r4-bell-resend-error">{jobs.resend.error.text}</span>}
            </div>
            <button type="button" className="r4hb-btn" onClick={() => onGo(it)} disabled={it.go === 'resend' && jobs.resend.busyId !== null} aria-busy={busy || undefined} data-testid="r4-bell-go">{busy ? 'Sending\u2026' : it.action}</button>
          </div>
        );
      })}
      {jobs.more > 0 && <p className="r4hb-bpe" data-testid="r4-bell-more">and {jobs.more} more</p>}
    </div>
  );
}

/** The bell: pip = jobs on this page + other pages' to-dos; tap opens the dropdown. */
export function R4HomeBell({ jobs }: { jobs: R4Jobs }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const close = () => { setOpen(false); btn.current?.focus(); };
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(R4_BELL_OPEN, onOpen);
    return () => window.removeEventListener(R4_BELL_OPEN, onOpen);
  }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    const onDown = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) close(); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('pointerdown', onDown); };
  }, [open]);
  const go = (it: R4Job) => {
    if (it.go === 'resend') { jobs.resend.run(it.id); return; }
    const to = jobs.pathOf(it);
    setOpen(false);
    if (to) navigate(to);
  };
  const n = jobs.count;
  const label = jobs.failed ? 'Jobs, could not load some' : n === 0 ? 'Jobs, nothing waiting' : `Jobs, ${n} waiting`;
  return (
    <div ref={box} className="r4hb-wrap">
      <button ref={btn} type="button" className="r4hb-bell" aria-label={label} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)} data-testid="r4-bell">
        <Bell aria-hidden="true" style={{ width: 26, height: 26 }} strokeWidth={2} />
        {jobs.failed ? <span className="r4hb-pip r4hb-pip-bad" data-testid="r4-bell-pip">!</span> : n > 0 && <span className="r4hb-pip" data-testid="r4-bell-pip">{n}</span>}
      </button>
      {open && <R4BellPanel jobs={jobs} onGo={go} />}
    </div>
  );
}

/** Design 2 top bar, organiser Home only (spec 26 top bar): calendar link, "Organiser", bell, Switch pill. */
export function R4HomeTopBar() {
  const scope = usePageScope();
  const pageId = scope.pageId ?? null;
  const jobs = useR4JobsShared();
  return (
    <header className="r4hb-hdr" data-testid="r4-home-topbar">
      <GuardedLink to="/" data-testid="site-home-link" aria-label="Bachata Calendar" className="r4hb-cal">
        <Calendar aria-hidden="true" style={{ width: 26, height: 26 }} strokeWidth={2} />
        <ArrowUpRight aria-hidden="true" style={{ width: 12, height: 12 }} strokeWidth={2} />
      </GuardedLink>
      <span className="r4hb-role" data-testid="r4-role-word">Organiser</span>
      <span className="r4hb-sp" />
      <R4HomeBell jobs={jobs} />
      <ErrorBoundary fallback={<></>}>
        <Suspense fallback={<span style={{ height: 44, width: 44 }} aria-hidden="true" />}>
          <ProfileSwitcher where={{ area: 'organiser', organiserId: pageId }} pill />
        </Suspense>
      </ErrorBoundary>
    </header>
  );
}
