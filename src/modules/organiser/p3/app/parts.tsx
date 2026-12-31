import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { RemovedToast } from '../r4/r4Notices';
import './orgApp.css';

/** A row of the soft look: words left, a short word right. `to` = a link, `onClick` = a button, neither = plain. */
export function Li({ to, onClick, title, sub, end, hot, testId, disabled }: { to?: string; onClick?: () => void; title: ReactNode; sub?: ReactNode; end?: ReactNode; hot?: boolean; testId?: string; disabled?: boolean }) {
  const cls = hot ? 'oa-li oa-hot' : 'oa-li';
  const body = <><b>{title}{sub && <small>{sub}</small>}</b>{end !== undefined && <span className="oa-end">{end}</span>}</>;
  if (to) return <Link to={to} className={cls} data-testid={testId}>{body}</Link>;
  if (onClick) return <button type="button" className={cls} onClick={onClick} disabled={disabled} data-testid={testId}>{body}</button>;
  return <div className={cls} data-testid={testId}>{body}</div>;
}

/** A row's lone chevron, at the drawn size. */
export const MORE = <span className="oa-chev">&rsaquo;</span>;

/** The create flow's words for "it went live" (RESULT_COPY.live); the drawing says it shorter. */
const CREATED_LIVE = 'It is live. Dancers can find it now.';

/** The finished-action message a screen was sent here with. A new live event gets the drawn words. */
export function AppToast() {
  const location = useLocation();
  const navigate = useNavigate();
  const made = (location.state as { p3Toast?: unknown } | null)?.p3Toast === CREATED_LIVE;
  const [live, setLive] = useState(false);
  useEffect(() => {
    if (!made) return;
    setLive(true);
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [made, navigate, location.pathname, location.search]);
  useEffect(() => {
    if (!live) return;
    const t = window.setTimeout(() => setLive(false), 6000);
    return () => window.clearTimeout(t);
  }, [live]);
  return <>{live && <p className="r4-toast" role="status" data-testid="oa-live-toast">Your event is live.</p>}{!made && <RemovedToast />}</>;
}

/** The pushed screen's title with its way back: the previous screen, else `to` (opened from its address). */
export function Head({ title, back, to }: { title: string; back: string; to: string }) {
  const navigate = useNavigate();
  const go = () => { if ((window.history.state as { idx?: number } | null)?.idx) navigate(-1); else navigate(to, { replace: true }); };
  return (
    <div className="oa-h">
      <h1>{title}</h1>
      <button type="button" className="oa-chip" onClick={go} data-testid="oa-back">&lsaquo; {back}</button>
    </div>
  );
}

/** The drawn dark strip above the bar, for a few seconds. The page says the same words, so a reader hears them once. */
export function Strip({ text }: { text: string }) {
  return <Toast key={text} text={text} />;
}

/** Mounted afresh for new words (the key above), so its seconds start again. */
function Toast({ text }: { text: string }) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setOn(false), 6000);
    return () => window.clearTimeout(t);
  }, []);
  return on ? <p className="r4-toast" aria-hidden="true" data-testid="oa-strip">{text}</p> : null;
}

/** A read that failed: the drawn state, with the way out. */
export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" data-testid="oa-error">
      <div className="oa-card"><b className="oa-big">We could not load this</b><span>Nothing was changed.</span></div>
      <button type="button" className="oa-go" onClick={onRetry}>Try again</button>
    </div>
  );
}

/** Money and Refunds opened from an old link by someone who is not the owner. */
export function OwnerOnly() {
  return <div className="oa-card" data-testid="oa-owner-only"><b className="oa-big">Only the owner handles money</b><span>Ask the owner of this page.</span></div>;
}
