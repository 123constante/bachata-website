// The one screen between a Profile tap and the person's own home (moves into the app at "build this").
// It only shows things: which shape, loading or failed. Who is asking and where they go is decided outside.
import './profileLoading.css';

export type HomeShape = 'organiser' | 'dancer' | 'unknown';

interface Props { shape: HomeShape; failed?: boolean; onRetry?: () => void }

const Bar = ({ w, h, m = '0' }: { w: string; h: number; m?: string }) => (
  <div className="pl-g" style={{ width: w, height: h, margin: m }} />
);

const Failed = ({ onRetry }: { onRetry?: () => void }) => (
  <div className="pl-fail" role="alert">
    <b>We could not load this</b>
    <span>Check your signal, then try again.</span>
    <button type="button" className="pl-btn" onClick={onRetry}>Try again</button>
  </div>
);

/** Organiser frame: same classes and icons as the real R4 top bar and tabs. */
const OrganiserFrame = ({ children }: { children: React.ReactNode }) => (
  <div className="p3-theme p3-frame r4-look r4-mh" data-theme="light">
    <header className="pl-ohead">
      <a href="/" aria-label="Bachata Calendar" className="pl-cal">
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M7 17 17 7M7 7h10v10" /></svg>
      </a>
      <span className="pl-role">Organiser</span>
      <span style={{ flex: 1 }} />
      <Bar w="44px" h={36} />
      <Bar w="106px" h={44} />
    </header>
    <main className="r4-main p3-main">{children}</main>
    <nav className="r4-tabs r4-tabs-you r4-tabs-mh" aria-label="Main">
      {(['Home', 'Events', 'Tickets', 'You'] as const).map((t) => (
        <span key={t} className="r4-tab" aria-current={t === 'Home' ? 'page' : undefined}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">{ICON[t]}</svg>
          {t}
        </span>
      ))}
    </nav>
  </div>
);

const ICON = {
  Home: (<><path d="M3 11 12 3l9 8" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></>),
  Events: (<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18" /><path d="M8 3v4" /><path d="M16 3v4" /></>),
  Tickets: (<><path d="M3 9V6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v3a3 3 0 0 0 0 6v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a3 3 0 0 0 0-6Z" /><path d="M14 5v14" strokeDasharray="2 3" /></>),
  You: (<><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>),
};

export function ProfileLoading({ shape, failed = false, onRetry }: Props) {
  if (shape === 'dancer') {
    // The real dancer shell (top bar, tabs) wraps this; only the middle is drawn here.
    return failed ? <Failed onRetry={onRetry} /> : (
      <div className="pl-body pl-dancer" aria-busy="true">
        <span className="sr-only">Loading&hellip;</span>
        <Bar w="110px" h={12} m="2px 0 14px" /><Bar w="280px" h={34} m="0 0 8px" /><Bar w="200px" h={34} m="0 0 14px" />
        <Bar w="150px" h={16} m="0 0 34px" /><Bar w="100%" h={46} m="0 0 10px" /><Bar w="100%" h={46} />
      </div>
    );
  }
  const body = failed ? <Failed onRetry={onRetry} /> : (
    <div className="pl-body" aria-busy="true">
      <span className="sr-only">Loading&hellip;</span>
      {shape === 'organiser' ? (
        <>
          <Bar w="80px" h={14} m="2px auto 14px" /><Bar w="260px" h={28} m="0 auto 12px" /><Bar w="210px" h={16} m="0 auto 20px" />
          <Bar w="100%" h={52} /><Bar w="100%" h={76} m="44px 0 0" />
        </>
      ) : (
        <><Bar w="160px" h={28} m="40px auto 16px" /><Bar w="100%" h={76} m="0 0 12px" /><Bar w="100%" h={76} /></>
      )}
    </div>
  );
  return shape === 'organiser' ? <OrganiserFrame>{body}</OrganiserFrame> : <div className="pl-plain">{body}</div>;
}
