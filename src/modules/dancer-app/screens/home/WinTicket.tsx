// S1, the winner's home card. It only shows things: the wins are handed in (homeRaffleWin.tsx reads them).
// The ticket is today's live ticket (same sizes and colours) with the date's own facts added: venue, address, Map, See the event.
import { lazy, Suspense, useState } from 'react';
import { Calendar } from 'lucide-react';
import { Link } from 'react-router-dom';
import { doorUrl } from '@/modules/raffle-win/model';
import { NightFacts, type NightFactsData } from './NightFacts';

const TicketQrCode = lazy(() => import('@/modules/tickets/TicketQrCode'));

export type WinTicketData = {
  id: string;
  /** The night this win is for: "I can't come" needs both ids. */
  occurrenceId: string | null;
  /** The date's own title when it has one, else the event's name. */
  title: string;
  /** The event's name, only when the date has its own title. */
  seriesName: string | null;
  dateLine: string;
  timeLine: string | null;
  /** That date's flyer. Null: the title is drawn in its place. */
  posterUrl: string | null;
  /** Null: the server sent no venue, so the block is left out. */
  facts: NightFactsData | null;
  qrToken: string;
  canGiveBack: boolean;
};

const svgP = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const BigIcon = () => <svg {...svgP} width={16} height={16}><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" /></svg>;
const ShareBoxIcon = () => <svg {...svgP} width={20} height={20}><path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" /></svg>;
const plainButton = { background: 'none', border: 0, padding: 0, color: 'inherit', font: 'inherit', textAlign: 'left' as const };
// The card's live colours (the same values homeRaffleWin.tsx sets on its .hgl section).
const HGL_CSS = `
.hgl{--card:#27201c;--ink:#f7eee7;--muted:#bba99e;--line:#3d322c;--brand:#ff6f5e;--brand-ink:#2a0f0a;--gold:#f2b544;--ok:#62d39d;--ok-soft:#173326;--shadow:0 10px 30px rgba(0,0,0,.45);--bg:var(--da-bg)}`;
const FRAUNCES = 'Fraunces, Georgia, serif';
const GRADIENT = 'linear-gradient(160deg,#5b1636 0%,#dc4433 55%,#f2b544 100%)';
const INK = 'var(--b-ink, var(--da-text))';
const NOTCH = { position: 'absolute' as const, top: -12, width: 22, height: 22, borderRadius: '50%', background: 'var(--da-bg)', border: '1px solid var(--line)' };
const STUB = { display: 'flex', alignItems: 'center', gap: 14, width: '100%', padding: '14px 16px', minHeight: 124, textAlign: 'left' as const };
const META = { margin: '4px 0 0', fontSize: 14, display: 'flex', gap: 8, alignItems: 'center', color: 'var(--muted)' };
const CANT = { minHeight: 44, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'inherit', fontWeight: 700, textDecoration: 'underline' };

/** One ticket: that date's flyer, title, date and time, the facts block, then the door code. */
function WinTicket({ win, showSeries, onDoor }: { win: WinTicketData; showSeries: boolean; onDoor: (win: WinTicketData) => void }) {
  // A flyer that fails to load gives way to the title, never a broken image.
  const [badPoster, setBadPoster] = useState<string | null>(null);
  const poster = win.posterUrl !== badPoster ? win.posterUrl : null;
  const onError = () => setBadPoster(win.posterUrl);
  return (
    <div data-testid="raffle-win-ticket" style={{ borderRadius: 22, overflow: 'hidden', border: '1px solid var(--line)', background: 'var(--card)', boxShadow: 'var(--shadow)', color: 'var(--ink)' }}>
      <div style={poster ? { position: 'relative', height: 170, overflow: 'hidden', background: '#000' } : { position: 'relative', height: 170, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', overflow: 'hidden', color: '#fff', background: GRADIENT }}>
        {poster ? (
          <>
            <img src={poster} alt="" aria-hidden="true" loading="eager" onError={onError} style={{ position: 'absolute', inset: -20, width: 'calc(100% + 40px)', height: 'calc(100% + 40px)', objectFit: 'cover', filter: 'blur(18px) brightness(.6)', maxWidth: 'none' }} />
            <img data-testid="raffle-win-flyer" src={poster} alt="" loading="eager" onError={onError} style={{ position: 'relative', display: 'block', width: '100%', height: '100%', objectFit: 'contain' }} />
          </>
        ) : <b data-testid="gt-flyer-title" style={{ fontFamily: FRAUNCES, fontWeight: 800, fontSize: 24, lineHeight: 1.05, textShadow: '0 2px 10px rgba(0,0,0,.3)', padding: win.title.length > 40 ? '40px 16px 8px' : '0 16px' }}>{win.title}</b>}
        <span data-testid="gt-chip" style={{ position: 'absolute', top: 12, left: 12, display: 'inline-flex', alignItems: 'center', gap: 6, background: '#f2b544', color: '#3a2500', fontWeight: 800, fontSize: 12, padding: '6px 10px', borderRadius: 14, letterSpacing: '.02em' }}>FREE ENTRY</span>
      </div>
      <div style={{ padding: '14px 16px 14px' }}>
        <b data-testid="raffle-win-title" style={{ display: 'block', fontFamily: FRAUNCES, fontWeight: 800, fontSize: 21, lineHeight: 1.15, color: 'var(--ink)', overflowWrap: 'anywhere' }}>{win.title}</b>
        {showSeries && win.seriesName && <span data-testid="raffle-win-series" style={{ display: 'block', marginTop: 2, fontSize: 13, color: 'var(--muted)', overflowWrap: 'anywhere' }}>{win.seriesName}</span>}
        <p data-testid="raffle-win-date" style={META}><Calendar size={16} aria-hidden="true" /> <span>{win.dateLine}{win.timeLine ? `, ${win.timeLine}` : ''}</span></p>
        {win.facts && <NightFacts facts={win.facts} />}
      </div>
      <div style={{ position: 'relative', borderTop: '2px dashed var(--line)', margin: '0 14px' }} data-testid="gt-perf">
        <span aria-hidden="true" style={{ ...NOTCH, left: -26 }} />
        <span aria-hidden="true" style={{ ...NOTCH, right: -26 }} />
      </div>
      <button type="button" className="da-tap" data-testid="raffle-win-qr" aria-label="Tap to show at the door" onClick={() => onDoor(win)} style={{ ...plainButton, ...STUB }}>
        <span style={{ width: 92, flex: 'none', lineHeight: 0 }}><Suspense fallback={null}><TicketQrCode token={doorUrl(window.location.origin, win.qrToken)} /></Suspense></span>
        <span>
          <b style={{ display: 'block', fontSize: 17, lineHeight: 1.2 }}>Tap to show at the door</b>
          <span style={{ fontSize: 13, color: 'var(--muted)' }}>Opens big and bright</span><br />
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 8, background: 'var(--brand)', color: 'var(--brand-ink)', fontWeight: 800, fontSize: 13, padding: '8px 12px', borderRadius: 14 }}><BigIcon /> Make it big</span>
        </span>
      </button>
    </div>
  );
}

const cantPath = (w: WinTicketData) => `/dashboard/cant-come?win=${encodeURIComponent(w.id)}&night=${encodeURIComponent(w.occurrenceId ?? '')}`;

/**
 * The card on Home. One win: today's order (ticket, Tell a friend, I can't come).
 * Two or more: one ticket each, soonest first, each under its own "when" line and with its own "I can't come".
 */
export function WinCard({ hi, heading, wins, whenLines, showSeries, onDoor, onShare, wonLine }: {
  hi: string; heading: string; wins: WinTicketData[];
  /** One line per win ("In 19 days"), shown only when there are two or more. */
  whenLines: string[];
  showSeries: boolean; onDoor: (win: WinTicketData) => void; onShare: () => void;
  /** Just won: this line replaces the greeting, the tickets drop in and sharing is the main button. */
  wonLine?: string;
}) {
  const many = wins.length > 1;
  return (
    <section data-testid="raffle-win-card" className="hgl" style={{ display: 'grid', gap: 12, position: 'relative' }}>
      <style>{HGL_CSS}</style>
      {!wonLine && <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--b-mute, var(--da-text-muted))' }}>{hi}</p>}
      <h1 data-testid="gt-heading" style={{ margin: '2px 0 14px', fontFamily: FRAUNCES, fontWeight: 800, fontSize: 26, lineHeight: 1.15, color: INK }}>{heading}</h1>
      {wonLine && <p style={{ margin: 0, fontSize: 15, color: INK }}>{wonLine}</p>}
      {wins.map((w, i) => (
        <div key={w.id} className={wonLine ? 'gt-drop' : undefined} style={{ display: 'grid', gap: 8 }}>
          {many && <h2 data-testid="gt-when" style={{ margin: i ? '10px 0 0' : 0, fontFamily: FRAUNCES, fontSize: 18, lineHeight: 1.2, fontWeight: 800, color: INK }}>{whenLines[i]}</h2>}
          <WinTicket win={w} showSeries={showSeries} onDoor={onDoor} />
          {many && w.canGiveBack && <Link to={cantPath(w)} className="da-tap" data-testid="gt-cant-come" style={CANT}>I can&rsquo;t come on {w.dateLine}</Link>}
        </div>
      ))}
      <button type="button" className="da-tap" data-testid="gt-share" onClick={onShare}
        style={{ minHeight: 52, width: '100%', borderRadius: 16, fontWeight: 800, fontSize: 16, border: wonLine ? 0 : '1.5px solid var(--line)', background: wonLine ? 'var(--brand)' : 'var(--card)', color: wonLine ? 'var(--brand-ink)' : 'var(--ink)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
        <ShareBoxIcon /> Tell a friend
      </button>
      {!many && wins[0]?.canGiveBack && <Link to={cantPath(wins[0])} className="da-tap" data-testid="gt-cant-come" style={CANT}>I can&rsquo;t come</Link>}
    </section>
  );
}
