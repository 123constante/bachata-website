import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createPortal } from 'react-dom';
import { LoadingShapes } from '../../ui/StateKit';
import { fetchNightCount } from '../dash/pastNights';
import { fetchRaffleNights, raffleNightsQueryKey, saveWinnerCame } from '../events/raffle/raffleApi';
import type { PastWinner, RaffleNight } from '../events/raffle/raffleModel';
import { monthOf, winnersOf } from './R4RaffleV2';
import './pastSheets.css';
import './raffleTimeline.css';

const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Weekday, day and month words from the date itself (YYYY-MM-DD), always written in full. */
function dateWords(iso: string): { dow: string; day: string; mon: string } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return { dow: DOW[dt.getUTCDay()], day: String(+m[3]), mon: MON[+m[2] - 1] };
}

export interface PastDate { seriesId: string; date: string; occ: string | null; cancelled?: boolean }

/** A full page over the screen in the Timeline look: back arrow, two-line title, Close. Escape closes; closing never saves. */
function PastPage({ label, small, title, backLabel, onBack, onClose, children }: { label: string; small: string; title: string; backLabel: string; onBack: () => void; onClose: () => void; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    root.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close.current(); } };
    document.addEventListener('keydown', onKey, true);
    return () => { document.removeEventListener('keydown', onKey, true); before?.focus?.(); };
  }, []);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="rtl-o rtl-page" role="dialog" aria-modal="true" aria-label={label} ref={root} tabIndex={-1} data-testid="v2-sheet">
      <header className="bar">
        <button type="button" className="bk" aria-label={backLabel} onClick={onBack} data-testid="pst-back">&larr;</button>
        <div><small>{small}</small><h1>{title}</h1></div>
        <button type="button" className="cls" onClick={onClose} data-testid="v2-sheet-close">Close</button>
      </header>
      {children}
    </div>,
    document.body,
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" data-testid="pst-error">
      <p className="pst-err" style={{ margin: '12px 0' }}>We could not load this.</p>
      <button type="button" className="quiet pst-retry" onClick={onRetry} data-testid="pst-retry">Try again</button>
    </div>
  );
}

/** A finished event: what it sold, who won, and "Did they come?". */
export function PastDateSheet({ d, onClose, onBack, name }: {
  d: PastDate; onClose: () => void;
  /** Back to the list of past events; absent, the arrow closes. */
  onBack?: () => void;
  /** The party's name for the title; absent, the title is the date. */
  name?: string;
}) {
  const w = dateWords(d.date);
  const title = w ? `${w.dow} ${w.day} ${w.mon}` : 'Past event';
  const occ = d.occ;
  const [openedAt] = useState(() => Date.now());
  const reads = !!occ && !d.cancelled;
  const count = useQuery({ queryKey: ['organiser-past-night-count', d.seriesId, occ], queryFn: () => fetchNightCount(d.seriesId, occ as string), enabled: reads, staleTime: 60_000, retry: 1 });
  const raffle = useQuery({ queryKey: raffleNightsQueryKey(d.seriesId), queryFn: () => fetchRaffleNights(d.seriesId), enabled: reads, staleTime: 60_000, retry: 1 });
  const night = raffle.data?.kind === 'ok' ? raffle.data.read.nights.find((n) => n.occurrenceId === occ) : undefined;
  const cancelled = !!d.cancelled || night?.chip === 'cancelled';
  const loading = reads && (count.isPending || raffle.isPending);
  const failed = reads && !loading && (count.isError || (raffle.isError && !raffle.data));
  const retry = () => { if (count.isError) void count.refetch(); if (raffle.isError) void raffle.refetch(); };
  const sold = !cancelled && count.data && typeof count.data.ticketsSold === 'number' && count.data.ticketsSold > 0 ? count.data : null;
  // Did the winner turn up? Only no answer frees the winner. The answer can be changed.
  const winners = !cancelled && raffle.data?.kind === 'ok' ? night?.winners ?? [] : [];
  // The tile: every winner that can be asked about (a missing name reads "Name not shown"), else the one name the read gives.
  const names = cancelled || !night ? [] : winners.length ? winnersOf(night) : night.winner?.firstName ? [night.winner.firstName] : [];
  const viewOnly = raffle.data?.kind === 'ok' && !raffle.data.read.canEdit;
  const ready = !loading && !failed;
  // A party can end after midnight. Its close time is its end: until then the server takes no answer.
  const running = !cancelled && !!night?.cutoffAt && Date.parse(night.cutoffAt) > openedAt;
  // Somebody won and did not come (or has no name): still say who won.
  const story = winners.some((x) => x.name === null) ? 'Winner: name not shown.' : winners.some((x) => x.came === false && !x.scanned) ? `${names.join(', ')} won.` : null;
  return (
    <PastPage label={title} small={name ? 'Past events' : 'Past event'} title={name ?? title} backLabel={onBack ? 'Back to past events' : 'Back'} onBack={onBack ?? onClose} onClose={onClose}>
      <div data-testid="pst-date">
        {loading && <div className="in"><LoadingShapes layout="tiles" testId="pst-loading" /></div>}
        {failed && <div className="in"><LoadError onRetry={retry} /></div>}
        {ready && (
          <div className="pasthead">
            <p className="big">{title}</p>
            {(sold || names.length > 0) && (
              <div className="tiles" data-testid="pst-tiles">
                {sold && <div className="tile" data-testid="pst-sold"><span><b>{sold.ticketsSold}</b>Sold</span></div>}
                {sold && <div className="tile" data-testid="pst-came"><span><b>{sold.cameIn ?? 0}</b>Came in</span></div>}
                {names.length > 0 && <div className="tile wide" data-testid="pst-winner"><span><b>{names.join(', ')}</b>Raffle winner</span></div>}
              </div>
            )}
          </div>
        )}
        {ready && (
          <div className="in">
            {story && <p className="story" data-testid="pst-story">{story}</p>}
            {running && winners.length > 0 && <p className="hint" style={{ margin: '0 0 4px' }} data-testid="pst-running">You can answer when the party has finished.</p>}
            {occ && winners.map((x) => <DidCome key={x.winId} {...x} seriesId={d.seriesId} occ={occ} viewOnly={viewOnly} running={running} />)}
            {!running && <p className="foot" style={winners.length ? undefined : { marginTop: 0, fontSize: 16 }} data-testid="pst-why">{cancelled ? 'This event was cancelled.' : winners.length ? <>This event is over, so its details can&rsquo;t be changed.</> : <>This event is over, so it can&rsquo;t be changed.</>}</p>}
          </div>
        )}
      </div>
    </PastPage>
  );
}

const PAST_PAGE = 12;
const pastNightsOf = (nights: readonly RaffleNight[], today: string): RaffleNight[] =>
  nights.filter((n) => n.date < today && n.chip !== 'cancelled').sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

/** The party's past events, newest first, by month. Tap one to open it. */
export function PastEventsSheet({ seriesId, today, onPick, onClose, name }: {
  seriesId: string; today: string; onPick: (d: PastDate) => void; onClose: () => void;
  /** The party's name for the small line over the title. */
  name?: string;
}) {
  const q = useQuery({ queryKey: raffleNightsQueryKey(seriesId), queryFn: () => fetchRaffleNights(seriesId), staleTime: 60_000, retry: 1 });
  const [upTo, setUpTo] = useState(PAST_PAGE);
  const all = q.data?.kind === 'ok' ? pastNightsOf(q.data.read.nights, today) : [];
  const nights = all.slice(0, upTo);
  const months: { m: string; rows: RaffleNight[] }[] = [];
  for (const n of nights) {
    const m = monthOf(n.date);
    const last = months[months.length - 1];
    if (last && last.m === m) last.rows.push(n); else months.push({ m, rows: [n] });
  }
  return (
    <PastPage label="Past events" small={name ?? ''} title="Past events" backLabel="Back to the raffle" onBack={onClose} onClose={onClose}>
      <div className="in" style={{ paddingTop: 0 }} data-testid="pst-events">
        {q.isPending && <div style={{ paddingTop: 16 }}><LoadingShapes layout="tiles" testId="pst-loading" /></div>}
        {(q.isError || q.data?.kind === 'refused') && <LoadError onRetry={() => void q.refetch()} />}
        {!q.isPending && !q.isError && q.data?.kind !== 'refused' && nights.length === 0 && <p className="plain" style={{ paddingTop: 16 }} data-testid="pst-none">No past events yet.</p>}
        {nights.length > 0 && (
          <div data-testid="pst-dates">
            {months.map(({ m, rows }) => (
              <div key={m}>
                <h2 className="mh">{m}</h2>
                <ol>
                  {rows.map((n) => {
                    const w = dateWords(n.date);
                    const names = winnersOf(n);
                    return w ? (
                      <li key={n.occurrenceId}>
                        <button type="button" className={`tlrow ${names.length ? 'k-w' : 'k-wait'}`} data-testid="pst-old" data-date={n.date} onClick={() => onPick({ seriesId, date: n.date, occ: n.occurrenceId })}>
                          <i className="dot" />
                          <span className="dt">{w.dow} {w.day}</span>
                          <span className="tx go-in"><span>{names.length ? `${names.length > 1 ? 'Winners' : 'Winner'}: ${names.join(', ')}` : ''}</span><em aria-hidden="true">&rsaquo;</em></span>
                        </button>
                      </li>
                    ) : null;
                  })}
                </ol>
              </div>
            ))}
            {all.length > upTo && <button type="button" className="more" data-testid="pst-older" onClick={() => setUpTo((n) => n + PAST_PAGE)}>Show older <span aria-hidden="true">&darr;</span></button>}
          </div>
        )}
      </div>
    </PastPage>
  );
}

/** One winner's question. A failed save keeps the old answer and says so. */
function DidCome({ winId, name, came: saved, scanned, seriesId, occ, viewOnly, running }: PastWinner & { seriesId: string; occ: string; viewOnly: boolean; running: boolean }) {
  const qc = useQueryClient();
  const [mine, setMine] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);
  const came = mine ?? saved;
  const who = name ?? 'the winner';
  if (scanned) return <div className="wrow" data-testid="pst-did-come"><p className="okm"><span>{name ?? 'The winner'} came.</span> <span>Scanned at the door.</span></p></div>;
  const answer = async (value: boolean) => {
    if (inFlight.current || value === came) return;
    inFlight.current = true; setBusy(true); setFailed(false);
    try {
      await saveWinnerCame(winId, occ, value);
      setMine(value);
      void qc.invalidateQueries({ queryKey: raffleNightsQueryKey(seriesId) });
    } catch {
      setFailed(true);
    }
    inFlight.current = false; setBusy(false);
  };
  return (
    <div className="wrow" data-testid="pst-did-come">
      <h4>Did {who} come?</h4>
      <div className="yn">
        <button type="button" disabled={viewOnly || running || busy} aria-pressed={came === true} onClick={() => void answer(true)}>Yes</button>
        <button type="button" disabled={viewOnly || running || busy} aria-pressed={came === false} onClick={() => void answer(false)}>No</button>
      </div>
      {running ? null
        : viewOnly ? <p className="vo">View only: ask the owner.</p>
          : failed ? <p className="m erm" role="alert">That did not save. Try again.</p>
            : came !== null && <p className="m okm" role="status">Saved. You can change it.</p>}
    </div>
  );
}
