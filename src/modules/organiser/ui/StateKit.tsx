import { useEffect, useState, type ReactNode } from 'react';
import './stateKit.css';

type KitProps = { testId?: string };

export type LoadingLayout = 'list' | 'event' | 'form' | 'hero' | 'tiles';

function Sk({ k, n = 1 }: { k: 't' | 's' | 'r' | 'b' | 'h' | 'k'; n?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className={`org-sk ${k}`} aria-hidden="true" />
      ))}
    </>
  );
}

export function LoadingShapes({ layout, testId }: KitProps & { layout: LoadingLayout }) {
  return (
    <div className="org-state-kit" data-testid={testId}>
      <span role="status" className="org-vh">Loading</span>
      <Sk k="t" />
      <Sk k="s" />
      {layout === 'list' && <Sk k="r" n={3} />}
      {layout === 'event' && (
        <>
          <Sk k="b" n={2} />
          <Sk k="r" />
        </>
      )}
      {layout === 'form' && <Sk k="r" n={2} />}
      {layout === 'hero' && <Sk k="h" />}
      {layout === 'tiles' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 10 }}>
            <Sk k="k" n={3} />
          </div>
          <Sk k="r" n={2} />
        </>
      )}
    </div>
  );
}

export function SlowSignal({ onRetry, testId }: KitProps & { onRetry: () => void }) {
  return (
    <div className="org-state-kit" data-testid={testId}>
      <div className="org-slow" role="status">Still loading. Your signal is slow.</div>
      <button type="button" className="org-ghost" onClick={onRetry}>Try again</button>
    </div>
  );
}

/** True once `active` has stayed true for `ms`; false again when `active` goes false. */
export function useSlowAfter(active: boolean, ms = 6000): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) {
      setSlow(false);
      return undefined;
    }
    const id = setTimeout(() => setSlow(true), ms);
    return () => clearTimeout(id);
  }, [active, ms]);
  return active && slow;
}

export function NoSignalBanner({ testId }: KitProps) {
  return (
    <div className="org-state-kit" data-testid={testId}>
      <div className="org-banner" role="alert">No signal. Your text is kept.</div>
    </div>
  );
}

export function StateBlock({
  kind,
  onRetry,
  onGoToEvents,
  testId,
}: KitProps & { kind: 'error' | 'not-yours'; onRetry?: () => void; onGoToEvents?: () => void }) {
  const error = kind === 'error';
  const body = (
    <>
      <b>{error ? 'We could not load this' : 'You cannot open this event'}</b>
      <p>{error ? 'Nothing was lost.' : 'It is not on your organiser pages.'}</p>
      <button type="button" className="org-main" onClick={error ? onRetry : onGoToEvents}>
        {error ? 'Try again' : 'My events'}
      </button>
    </>
  );
  return (
    <div className="org-state-kit" data-testid={testId}>
      <div className="org-state">{error ? <div role="status">{body}</div> : body}</div>
    </div>
  );
}

/** True while the browser says it is online; follows the window online and offline events. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

/** The standard screen frame: no-signal banner when offline, then a nav row (with the back link when given), then the content. */
export function KitScreen({
  back,
  children,
  testId,
}: KitProps & { back?: { label: string; onClick: () => void }; children?: ReactNode }) {
  const online = useOnline();
  return (
    <div className="org-state-kit org-screen" data-testid={testId}>
      {!online && <NoSignalBanner />}
      <div className="org-nav">
        {back && (
          <button type="button" className="org-link" onClick={back.onClick}>
            <span aria-hidden="true">&lsaquo;</span>&nbsp;{back.label}
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

/** Loading shapes in the standard frame; after six seconds the slow-signal line and Try again appear under them. */
export function KitLoading({
  layout,
  back,
  onRetry,
  testId,
}: KitProps & { layout: LoadingLayout; back?: { label: string; onClick: () => void }; onRetry: () => void }) {
  const slow = useSlowAfter(true);
  return (
    <KitScreen back={back} testId={testId}>
      <LoadingShapes layout={layout} />
      {slow && <SlowSignal onRetry={onRetry} />}
    </KitScreen>
  );
}
