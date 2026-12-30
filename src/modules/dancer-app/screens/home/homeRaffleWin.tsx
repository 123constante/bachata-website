import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Calendar, Check, Lock, MapPin } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

import { Card } from '@/modules/organiser/ui';
import { useAuth } from '@/hooks/useAuth';
import { flags } from '@/lib/featureFlags';
import { londonDaysBetweenKeys, londonTodayKey } from '@/lib/londonDate';
import { useMyDancerEdit } from '../../api/useMyDancerEdit';

import { NO_BOOKING, classOf, doorUrl, prizeWord, type CourseFact } from '../../../raffle-win/model';
import { parseCurrentWins, parseMyWins, parsePickAgain, takeFreshFlag, type PickAgain, type RaffleWinCard } from './raffleWinModel';
import { PickAgainCard } from './raffleNightCards';
import RaffleDoorView from './RaffleDoorView';
import { useMyRaffleWins } from './useMyRaffleWins';
import { WinCard, type WinTicketData } from './WinTicket';
import { goneSeen, markGoneSeen, readGives, takeCopiedNote } from '../../../raffle-win/give/giveApi';
import { GiveWaitingBox } from '../../../raffle-win/give/GiveFlow';
import { GiveGone } from '../../../raffle-win/screens/GiveStates';

const svgP = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
const BigIcon = () => <svg {...svgP} width={16} height={16}><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" /></svg>;
const ShareBoxIcon = () => <svg {...svgP} width={20} height={20}><path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" /></svg>;

const TicketQrCode = lazy(() => import('../../../tickets/TicketQrCode'));

// Decorative, fresh view only. NOT src/lib/confetti.ts: the event page imports that, and sharing it
// would make it a shared chunk (+1 first-load request on /event, chunk ratchet). A failed load no-ops.
const fireConfetti = () => {
  import('canvas-confetti').then((m) => m.default({ particleCount: 120, spread: 80, origin: { y: 0.3 } })).catch(() => undefined);
};

const plainButton = { background: 'none', border: 0, padding: 0, color: 'inherit', font: 'inherit', textAlign: 'left' as const };


const GT_CSS = `
.gt-cf{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.gt-cf i{position:absolute;left:var(--x);top:var(--y);width:8px;height:8px;border-radius:2px;background:var(--c);animation:gt-fall var(--d) linear var(--w) infinite}
@keyframes gt-fall{from{transform:translateY(-20px) rotate(0)}to{transform:translateY(160px) rotate(360deg)}}
@keyframes gt-drop{from{transform:translateY(-40px) scale(.9);opacity:0}to{transform:none;opacity:1}}
@keyframes gt-pop{from{transform:scale(1.6);opacity:0}to{transform:scale(1);opacity:1}}
.gt-drop{animation:gt-drop .6s cubic-bezier(.2,.9,.3,1.2) both}
.gt-stamp{rotate:-8deg;animation:gt-pop .5s both}
@media (prefers-reduced-motion:reduce){.gt-cf{display:none}.gt-drop,.gt-stamp{animation:none}}`;
const CONFETTI = ['#f2b544', '#dc4433', '#ffffff', '#62d39d', '#ff9d8f'];
const HGL_CSS = `
.hgl{--card:#27201c;--ink:#f7eee7;--muted:#bba99e;--line:#3d322c;--brand:#ff6f5e;--brand-ink:#2a0f0a;--gold:#f2b544;--ok:#62d39d;--ok-soft:#173326;--shadow:0 10px 30px rgba(0,0,0,.45);--bg:var(--da-bg)}`;
const COPIED = 'Link copied. Send it to a friend!';
const FRAUNCES = 'Fraunces, Georgia, serif';
const GRADIENT = 'linear-gradient(160deg,#5b1636 0%,#dc4433 55%,#f2b544 100%)';

// "A win card is on screen" store, so the greeting in HomeCView can hide its second hello.
let winShown = false;
const winListeners = new Set<() => void>();
const setWinShown = (v: boolean) => { if (winShown !== v) { winShown = v; winListeners.forEach((l) => l()); } };
const subWin = (l: () => void) => { winListeners.add(l); return () => { winListeners.delete(l); }; };
/** True while a raffle win card is shown on the dancer home. */
export const useHasRaffleWin = (): boolean => useSyncExternalStore(subWin, () => winShown, () => false);

const gtBtnLook = (primary: boolean) => ({ minHeight: 52, width: '100%', borderRadius: 16, fontWeight: 800, fontSize: 16, gap: 10, border: primary ? 0 : '1.5px solid var(--line)', background: primary ? 'var(--brand)' : 'var(--card)', color: primary ? 'var(--brand-ink)' : 'var(--ink)' });
const gtBtn = (primary: boolean) => ({ minHeight: 48, width: '100%', borderRadius: 14, fontWeight: 800, fontSize: 15, border: primary ? 0 : '1px solid var(--da-border)', background: primary ? 'var(--da-accent)' : 'none', color: primary ? 'var(--da-on-accent, #fff)' : 'var(--da-text)' });
const NOTCH_LOOK = { background: 'var(--da-bg)', border: '1px solid var(--line)' };
const NOTCH = { position: 'absolute' as const, top: -12, width: 22, height: 22, borderRadius: '50%', background: 'var(--da-bg)', border: '1px solid var(--da-border)' };
const NO_STUB = { display: 'flex', alignItems: 'center', gap: 14, width: '100%', padding: '14px 16px', minHeight: 124, textAlign: 'left' as const };

const greeting = (): string => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

/** 'tonight' | 'tomorrow' | 'in 5 days' for a London date key. */
const whenOf = (dateKey: string): string => {
  const days = londonDaysBetweenKeys(londonTodayKey(), dateKey);
  return days === null ? '' : days <= 0 ? 'tonight' : days === 1 ? 'tomorrow' : `in ${days} days`;
};

/** "Class 1 of 8 \u00b7 Tuesday 19 Jan" on a course; the plain date everywhere else. */
const dateOf = (n: CourseFact & { dateLine: string }): string => [classOf(n), n.dateLine].filter(Boolean).join(' \u00b7 ');

const shareWin = async (title: string, prize: string, onCopied: () => void) => {
  const url = window.location.origin;
  try {
    if (typeof navigator.share === 'function') { await navigator.share({ title, text: `I won a ${prize} at ${title}!`, url }); return; }
    await navigator.clipboard.writeText(url);
    onCopied();
  } catch { /* cancelled or blocked: nothing to say */ }
};

const Confetti = () => (
  <div className="gt-cf" aria-hidden="true" data-testid="gt-confetti">
    {Array.from({ length: 18 }, (_, i) => (
      <i key={i} style={{ '--x': `${(i * 37 + 9) % 100}%`, '--y': `${(i * 23) % 80}%`, '--c': CONFETTI[i % 5], '--d': `${2.6 + (i % 5) * 0.5}s`, '--w': `-${((i * 0.37) % 3).toFixed(2)}s` } as React.CSSProperties} />
    ))}
  </div>
);

/** The win has no night any more: offer another. */
const PickWin = ({ pick }: { pick: PickAgain }) => {
  const navigate = useNavigate();
  const first = useMyDancerEdit({ staleTime: 60_000 }).data?.first_name?.trim() || 'there';
  return <PickAgainCard why={pick.why} night={pick.night} chooseBy={pick.chooseBy} hi={`${greeting()}, ${first}`} onChoose={() => navigate(pick.pickPath)} />;
};

type Known = RaffleWinCard & { night: NonNullable<RaffleWinCard['night']> };
const isKnown = (c: RaffleWinCard): c is Known => c.night !== null;

/** Every win with a known night, one ticket each. A win whose night is not known keeps its lock box and code below them. */
const CurrentWins = ({ cards, fresh, onRetry, onShare }: { cards: RaffleWinCard[]; fresh: boolean; onRetry: () => void; onShare?: () => void }) => {
  const profile = useMyDancerEdit({ staleTime: 60_000 }).data;
  const [door, setDoor] = useState<WinTicketData | null>(null);
  const [toast, setToast] = useState('');
  const first = profile?.first_name?.trim() || 'there';
  if (door) return <RaffleDoorView token={door.qrToken} onBack={() => { setDoor(null); onRetry(); }} who={{ name: first, photoUrl: profile?.avatar_url ?? null, event: door.title }} />;
  const known = cards.filter(isKnown);
  const soonest = known[0].night;
  const won = fresh && cards.length === 1;
  const courses = cards.filter((c) => c.night?.isCourse).length;
  const wins = known.map((c): WinTicketData => ({
    id: c.giveBack?.winId ?? c.qrToken, occurrenceId: c.giveBack?.occurrenceId ?? null, title: c.night.title, seriesName: c.night.seriesName,
    // One win: the booking line sits with its date. With more, "I can't come on <date>" reuses the date, so the line goes below.
    dateLine: c.night.isCourse && cards.length === 1 ? `${dateOf(c.night)}. ${NO_BOOKING}` : dateOf(c.night), timeLine: null, posterUrl: c.night.posterUrl, facts: c.night.facts, qrToken: c.qrToken, canGiveBack: !!c.giveBack,
  }));
  const many = courses === 0 ? 'free nights' : courses === cards.length ? 'free classes' : 'free places';
  const heading = won ? `You won, ${first}!` : cards.length > 1 ? `You have ${cards.length} ${many}` : `Your ${prizeWord(soonest)} is ${whenOf(soonest.dateKey)}`;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 12, position: 'relative' }}>
      <style>{GT_CSS}</style>
      {fresh && <Confetti />}
      <WinCard hi={`${greeting()}, ${first}`} heading={heading} wins={wins} showSeries onDoor={setDoor}
        whenLines={known.map((c) => whenOf(c.night.dateKey).replace(/^./, (x) => x.toUpperCase()))}
        wonLine={won ? `Free entry to ${soonest.title}. This is your ticket.` : undefined}
        onShare={() => { onShare?.(); void shareWin(soonest.title, prizeWord(soonest), () => setToast(COPIED)); }} />
      {courses > 0 && cards.length > 1 && <p data-testid="gt-no-booking" style={{ margin: 0, fontSize: 14 }}>Free class: {NO_BOOKING}</p>}
      {toast && <div role="status" data-testid="gt-toast" style={{ fontSize: 14, fontWeight: 600 }}>{toast}</div>}
      {cards.filter((c) => c.night === null).map((c) => <GoldenWin key={c.qrToken} card={c} fresh={false} onRetry={onRetry} onReload={onRetry} />)}
    </div>
  );
};

/** Golden Ticket: the five win states on the dancer home (the only layout since flag cleanup F1). */
const GoldenWin = ({ card, fresh, onRetry, onShare, onReload }: { card: RaffleWinCard; fresh: boolean; onRetry: () => void; onShare?: () => void; onReload?: () => void }) => {
  const look = flags.homeGoldenLook;
  const [badPoster, setBadPoster] = useState<string | null>(null);
  const profile = useMyDancerEdit({ staleTime: 60_000 }).data;
  const [door, setDoor] = useState(false);
  const [toast, setToast] = useState('');
  const n = card.night;
  const first = profile?.first_name?.trim() || 'there';
  const title = n?.title ?? 'your night';
  if (door) return <RaffleDoorView token={card.qrToken} onBack={() => { setDoor(false); onReload?.(); }} who={{ name: first, photoUrl: profile?.avatar_url ?? null, event: title }} />;
  const share = () => { onShare?.(); return shareWin(title, prizeWord(n ?? {}), () => setToast(COPIED)); };
  const hi = greeting();
  const won = fresh && !card.attended && !!n;
  const heading = won ? `You won, ${first}!` : card.attended ? `You\u2019re in. Enjoy the ${n?.isCourse ? 'class' : 'night'}!` : n ? `Your ${prizeWord(n)} is ${whenOf(n.dateKey)}` : 'Your free night';
  const inkC = 'var(--b-ink, var(--da-text))';
  const wholeFlyer = look && !!n?.posterUrl && badPoster !== n.posterUrl;
  const meta = look ? { margin: '4px 0 0', fontSize: 14, display: 'flex', gap: 8, alignItems: 'center', color: 'var(--muted)' } : { margin: '2px 0 0', fontSize: 14, display: 'flex', gap: 6, alignItems: 'center' };
  const shareBtn = <button type="button" className="da-tap" data-testid="gt-share" style={{ ...(look ? gtBtnLook(won) : gtBtn(won)), display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }} onClick={() => void share()}><ShareBoxIcon /> Tell a friend</button>;
  return (
    <section data-testid="raffle-win-card" className={look ? 'hgl' : undefined} style={{ display: 'grid', gap: 12, position: 'relative' }}>
      <style>{look ? GT_CSS + HGL_CSS : GT_CSS}</style>
      {won && <Confetti />}
      {!won && <p style={look ? { margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--b-mute, var(--da-text-muted))' } : { margin: 0, fontSize: 14 }}>{hi}, {first}</p>}
      <h1 data-testid="gt-heading" style={look ? { margin: '2px 0 14px', fontFamily: FRAUNCES, fontWeight: 800, fontSize: won ? 28 : 26, lineHeight: 1.15, color: inkC } : { margin: 0, fontSize: won ? 28 : 24 }}>{heading}</h1>
      {won && <p style={{ margin: 0, fontSize: 15, ...(look ? { color: inkC } : {}) }}>Free entry to {title}. This is your ticket.</p>}
      <div data-testid="raffle-win-ticket" className={won ? 'gt-drop' : undefined} style={look ? { borderRadius: 22, overflow: 'hidden', border: '1px solid var(--line)', background: 'var(--card)', boxShadow: 'var(--shadow)', color: 'var(--ink)' } : { borderRadius: 22, overflow: 'hidden', border: '1px solid var(--da-border)', background: 'var(--da-card, transparent)' }}>
        {n ? (
          <>
            <div style={wholeFlyer ? { position: 'relative', height: 170, overflow: 'hidden', background: '#000' } : look ? { position: 'relative', height: 170, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center', overflow: 'hidden', color: '#fff', background: GRADIENT } : { position: 'relative', height: 170, display: 'grid', placeItems: 'center', background: n.posterUrl ? undefined : 'var(--da-border)' }}>
              {wholeFlyer ? (
                <>
                  <img src={n.posterUrl ?? ''} alt="" aria-hidden="true" style={{ position: 'absolute', inset: -20, width: 'calc(100% + 40px)', height: 'calc(100% + 40px)', objectFit: 'cover', filter: 'blur(18px) brightness(.6)', maxWidth: 'none' }} onError={() => setBadPoster(n.posterUrl)} />
                  <img data-testid="raffle-win-flyer" src={n.posterUrl ?? ''} alt="" style={{ position: 'relative', display: 'block', width: '100%', height: '100%', objectFit: 'contain' }} onError={() => setBadPoster(n.posterUrl)} />
                </>
              ) : look ? (card.attended ? null : <b data-testid="gt-flyer-title" style={{ fontFamily: FRAUNCES, fontWeight: 800, fontSize: 24, lineHeight: 1.05, textShadow: '0 2px 10px rgba(0,0,0,.3)', padding: '0 16px' }}>{n.title}</b>) : n.posterUrl ? <img data-testid="raffle-win-flyer" src={n.posterUrl} alt="" width={400} height={170} style={{ width: '100%', height: 170, objectFit: 'cover' }} /> : <b data-testid="gt-flyer-title" style={{ fontSize: 22 }}>{n.title}</b>}
              {!card.attended && <span data-testid="gt-chip" style={look ? { position: 'absolute', top: 12, left: 12, display: 'inline-flex', alignItems: 'center', gap: 6, background: '#f2b544', color: '#3a2500', fontWeight: 800, fontSize: 12, padding: '6px 10px', borderRadius: 14, letterSpacing: '.02em' } : { position: 'absolute', top: 12, left: 12, background: 'var(--da-accent)', color: 'var(--da-on-accent, #fff)', fontWeight: 800, fontSize: 12, padding: '4px 10px', borderRadius: 10 }}>FREE ENTRY</span>}
              {card.attended && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: 'rgba(20,60,40,.55)' }}><em className="gt-stamp" data-testid="gt-stamp" style={{ fontStyle: 'normal', fontWeight: 800, fontSize: 32, color: '#fff', border: '4px solid #fff', borderRadius: 14, padding: '4px 18px', ...(look ? { fontFamily: FRAUNCES } : {}) }}>YOU&rsquo;RE IN</em></div>}
            </div>
            <div style={{ padding: '14px 16px 12px' }}>
              <b data-testid="raffle-win-title" style={look ? { display: 'block', fontFamily: FRAUNCES, fontWeight: 800, fontSize: 21, lineHeight: 1.15, color: 'var(--ink)' } : { fontSize: 18 }}>{n.title}</b>
              <p data-testid="raffle-win-date" style={meta}><Calendar size={16} aria-hidden="true" /> <span>{dateOf(n)}{n.timeLine ? `, ${n.timeLine}` : ''}</span></p>
              {n.isCourse && !card.attended && <p data-testid="gt-no-booking" style={{ margin: '4px 0 0', fontSize: 14 }}>{NO_BOOKING}</p>}
              {n.venue && <p data-testid="raffle-win-venue" style={meta}><MapPin size={16} aria-hidden="true" /> <span>{n.venue}</span></p>}
            </div>
          </>
        ) : (
          <div data-testid="gt-lockbox" style={{ padding: '18px 16px', display: 'grid', gap: 8, justifyItems: 'center', textAlign: 'center', ...(look ? { color: 'var(--ink)' } : {}) }}>
            <Lock size={26} aria-hidden="true" />
            <b style={{ fontSize: 18 }}>Your night is locked</b>
            <p style={look ? { margin: 0, fontSize: 14, color: 'var(--muted)' } : { margin: 0, fontSize: 14 }}>We can&rsquo;t show the details right now. Your free entry is safe and your code still works.</p>
            <button type="button" className="da-tap" data-testid="gt-retry" style={look ? { ...gtBtnLook(false), minHeight: 44, fontSize: 14, width: 'auto', padding: '0 18px' } : gtBtn(false)} onClick={onRetry}>Try again</button>
          </div>
        )}
        <div style={{ position: 'relative', borderTop: `2px dashed ${look ? 'var(--line)' : 'var(--da-border)'}`, margin: '0 14px' }} data-testid="gt-perf">
          <span aria-hidden="true" data-testid="gt-notch-l" style={{ ...NOTCH, ...(look ? NOTCH_LOOK : {}), left: -26 }} />
          <span aria-hidden="true" data-testid="gt-notch-r" style={{ ...NOTCH, ...(look ? NOTCH_LOOK : {}), right: -26 }} />
        </div>
        {card.attended ? (
          <div data-testid="raffle-win-attended" style={NO_STUB}>
            <span aria-hidden="true" style={{ width: 92, height: 92, borderRadius: '50%', display: 'grid', placeItems: 'center', background: look ? 'var(--ok-soft)' : 'rgba(98,211,157,.2)', color: look ? 'var(--ok)' : '#2a9d6a', flex: 'none' }}><Check size={48} aria-hidden="true" /></span>
            <span><b style={{ display: 'block', fontSize: 17 }}>The door has scanned you</b><span style={{ fontSize: 13, ...(look ? { color: 'var(--muted)' } : {}) }}>Nothing more to show. Go and dance.</span></span>
          </div>
        ) : (
          <button type="button" className="da-tap" data-testid="raffle-win-qr" aria-label="Tap to show at the door" onClick={() => setDoor(true)} style={{ ...plainButton, ...NO_STUB }}>
            <span style={{ width: 92, flex: 'none', lineHeight: 0 }}><Suspense fallback={null}><TicketQrCode token={doorUrl(window.location.origin, card.qrToken)} /></Suspense></span>
            <span>
              <b style={{ display: 'block', fontSize: 17, lineHeight: 1.2 }}>Tap to show at the door</b>
              <span style={{ fontSize: 13, ...(look ? { color: 'var(--muted)' } : {}) }}>Opens big and bright</span><br />
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 8, background: look ? 'var(--brand)' : 'var(--da-accent)', color: look ? 'var(--brand-ink)' : 'var(--da-on-accent, #fff)', fontWeight: 800, fontSize: 13, padding: '8px 12px', borderRadius: 14 }}><BigIcon /> Make it big</span>
            </span>
          </button>
        )}
      </div>
      {(won || card.attended || !!n) && shareBtn}
      {card.giveBack && !!n && (
        <Link to={`/dashboard/cant-come?win=${encodeURIComponent(card.giveBack.winId)}&night=${encodeURIComponent(card.giveBack.occurrenceId)}`} className="da-tap" data-testid="gt-cant-come" style={{ minHeight: 44, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'inherit', fontWeight: 700, textDecoration: 'underline' }}>I can&rsquo;t come</Link>
      )}
      {toast && <div role="status" data-testid="gt-toast" style={{ fontSize: 14, fontWeight: 600 }}>{toast}</div>}
    </section>
  );
};

/** 'gone' sits above the ticket: a friend has the free night (until tapped away or the night is over). 'waiting' sits under it: their link is still out. */
const GiveNews = ({ part, data, onChanged }: { part: 'gone' | 'waiting'; data: unknown; onChanged: () => void }) => {
  const [note, setNote] = useState(() => (part === 'waiting' && takeCopiedNote() ? 'Link copied' : ''));
  const [away, setAway] = useState<string[]>([]);
  const gives = readGives(data);
  const today = londonTodayKey();
  const gone = gives.filter((g) => part === 'gone' && g.givenTo && !away.includes(g.winId) && !goneSeen(g.winId) && !(g.nightKey && g.nightKey < today));
  const waiting = gives.filter((g) => part === 'waiting' && g.waiting && !away.includes(g.winId));
  if (gone.length === 0 && waiting.length === 0 && !note) return null;
  return (
    <div data-testid="give-news" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 12, marginBottom: 12, ...(part === 'waiting' ? { marginTop: 12 } : {}) }}>
      {gone.map((g) => <GiveGone key={g.winId} card friend={g.givenTo ?? ''} night={g.night} onHome={() => { markGoneSeen(g.winId); setAway((a) => [...a, g.winId]); }} />)}
      {waiting.map((g) => (
        <GiveWaitingBox key={g.winId} give={g} onChanged={(how) => {
          if (how === 'cancelled') { setAway((a) => [...a, g.winId]); setNote('Cancelled. Your night is still yours.'); }
          onChanged();
        }} />
      ))}
      {note && <div role="status" data-testid="give-note" style={{ fontSize: 14, fontWeight: 600, color: 'var(--b-ink, var(--da-text))' }}>{note}</div>}
    </div>
  );
};

/**
 * Dashboard ticket card for a raffle winner (lazy: mounted by HomeScreen, so it rides outside the
 * first load). Renders NOTHING when the signed-in user has no locked win and none waiting for another night. `onShare` is supplied by W6.
 */
const HomeRaffleWin = ({ onShare }: { onShare?: () => void }) => {
  const { user } = useAuth();
  const signedIn = !!user && !user.is_anonymous;
  const [fresh] = useState(takeFreshFlag);
  // Just won or just picked a night: an answer remembered from before that is out of date.
  const [since] = useState(() => (fresh ? Date.now() : 0));
  // react-query, so the last good ticket outlives a failed re-read. Needs a QueryClientProvider (the app has one; tests bring theirs).
  const wins = useMyRaffleWins(signedIn ? user.id : undefined, since);
  const card = wins.kind === 'ready' ? parseMyWins(wins.data, true, londonTodayKey()) : null;
  const pick = wins.kind === 'ready' ? parsePickAgain(wins.data) : null;
  const hasCard = !!card;
  const shown = (hasCard || !!pick) && signedIn;
  useEffect(() => { setWinShown(shown); return () => setWinShown(false); }, [shown]);
  useEffect(() => { if (fresh && hasCard) fireConfetti(); }, [fresh, hasCard]);

  if (wins.kind === 'failed') {
    return (
      <section data-testid="raffle-win-load-failed">
        <div role="alert" style={{ margin: '18px 12px', border: '2px solid var(--b-ink, var(--da-border))', borderRadius: 14, padding: 14, background: 'var(--b-stub, transparent)', fontWeight: 600 }}>
          Your free night didn&rsquo;t load, if you have one. Check your connection.
          <button type="button" className="da-tap" data-testid="raffle-win-retry" style={{ display: 'block', width: '100%', minHeight: 44, marginTop: 12, fontWeight: 800, fontSize: 15, border: 0, borderRadius: 12, background: '#ff6f5e', color: '#2b0b05' }}
            onClick={wins.retry}>Retry</button>
        </div>
      </section>
    );
  }
  if (wins.kind !== 'ready') return null;
  const gone = <GiveNews part="gone" data={wins.data} onChanged={wins.retry} />;
  const waiting = <GiveNews part="waiting" data={wins.data} onChanged={wins.retry} />;
  if (!card) return <>{gone}{pick ? <PickWin pick={pick} /> : null}{waiting}</>;
  const current = flags.homeGoldenLook ? parseCurrentWins(wins.data) : [];
  if (current.some(isKnown)) return <>{gone}<CurrentWins cards={current} fresh={fresh} onRetry={wins.retry} onShare={onShare} />{waiting}</>;
  return <>{gone}<GoldenWin card={card} fresh={fresh} onRetry={wins.retry} onShare={onShare} onReload={wins.retry} />{waiting}</>;
};

export default HomeRaffleWin;
