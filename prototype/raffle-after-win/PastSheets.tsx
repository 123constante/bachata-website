import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import { LoadingShapes } from '@/modules/organiser/ui/StateKit';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { fetchNightCount } from '@/modules/organiser/p3/dash/pastNights';
import { fetchRaffleNights, raffleNightsQueryKey } from '@/modules/organiser/p3/events/raffle/raffleApi';
import type { RaffleNight } from '@/modules/organiser/p3/events/raffle/raffleModel';
import '@/modules/organiser/p3/r4/pastSheets.css';

const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d) => d.slice(0, 3));
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((m) => m.slice(0, 3));
/** Weekday, day and month words from the date itself (YYYY-MM-DD). */
function dateWords(iso: string): { dow: string; day: string; mon: string } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return { dow: DOW[dt.getUTCDay()], day: String(+m[3]), mon: MON[+m[2] - 1] };
}

export interface PastDate { seriesId: string; date: string; occ: string | null; cancelled?: boolean }

/** Frame ev-d-past-date: what a finished night did. Read only. */
export function PastDateSheet({ d, onClose }: { d: PastDate; onClose: () => void }) {
  const w = dateWords(d.date);
  const title = w ? `${w.dow} ${w.day} ${w.mon}` : 'Past event';
  const occ = d.occ;
  const reads = !!occ && !d.cancelled;
  const count = useQuery({ queryKey: ['organiser-past-night-count', d.seriesId, occ], queryFn: () => fetchNightCount(d.seriesId, occ as string), enabled: reads, staleTime: 60_000, retry: 1 });
  const raffle = useQuery({ queryKey: raffleNightsQueryKey(d.seriesId), queryFn: () => fetchRaffleNights(d.seriesId), enabled: reads, staleTime: 60_000, retry: 1 });
  const night = raffle.data?.kind === 'ok' ? raffle.data.read.nights.find((n) => n.occurrenceId === occ) : undefined;
  const cancelled = !!d.cancelled || night?.chip === 'cancelled';
  const loading = reads && (count.isPending || raffle.isPending);
  const failed = reads && !loading && (count.isError || raffle.isError);
  const retry = () => { if (count.isError) void count.refetch(); if (raffle.isError) void raffle.refetch(); };
  const sold = !cancelled && count.data && typeof count.data.ticketsSold === 'number' && count.data.ticketsSold > 0 ? count.data : null;
  const winner = !cancelled ? night?.winner?.firstName ?? null : null;
  // NEW (raffle job 2): one row per winner. The kind of case is made up by the prototype.
  const winners: WinnerAsk[] = !winner ? []
    : d.seriesId === 'two' ? [{ name: 'Ana' }, { name: 'Ben', scanned: true }]
    : d.seriesId === 'saved' ? [{ name: 'Ana', came: false }]
    : [{ name: winner }];
  const viewOnly = d.seriesId === 'viewonly';
  const to = occ ? P3_PATHS.eventNight(d.seriesId, occ) : '';
  return (
    <V2Sheet open title={title} onClose={onClose} closeWord="Close" className="pst-sheet">
      <div data-testid="pst-date">
        {loading && <LoadingShapes layout="tiles" testId="pst-loading" />}
        {failed && (
          <div role="alert" data-testid="pst-error">
            <p className="pst-err">We could not load this.</p>
            <button type="button" className="pst-retry" onClick={retry} data-testid="pst-retry">Try again</button>
          </div>
        )}
        {!loading && !failed && (sold || winner) && (
          <div className="pst-tiles" data-testid="pst-tiles">
            {sold && <Link to={to} className="pst-tile" data-testid="pst-sold"><b>{sold.ticketsSold}</b>Sold</Link>}
            {sold && <Link to={to} className="pst-tile" data-testid="pst-came"><b>{sold.cameIn ?? 0}</b>Came in</Link>}
            {winner && <Link to={to} className="pst-tile" data-testid="pst-winner"><b>{winner}</b>Raffle winner</Link>}
          </div>
        )}
        {/* NEW (raffle job 2): did the winner turn up? Only an answer of "no answer" frees the winner. The answer can be changed. */}
        {!loading && !failed && winners.map((x) => <DidCome key={x.name} {...x} viewOnly={viewOnly} />)}
        {!loading && !failed && <p className="pst-why" data-testid="pst-why">{cancelled ? 'This event was cancelled.' : winners.length ? <>This event is over, so its details can&rsquo;t be changed.</> : <>This event is over, so it can&rsquo;t be changed.</>}</p>}
      </div>
    </V2Sheet>
  );
}

const pastNightsOf = (nights: readonly RaffleNight[], today: string): RaffleNight[] =>
  nights.filter((n) => n.date < today && n.chip !== 'cancelled').sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, 12).reverse();

/** Frame ev-d-past-events: the series' past nights as grey tiles, oldest first, scrolled to the newest. */
export function PastEventsSheet({ seriesId, today, onPick, onClose }: { seriesId: string; today: string; onPick: (d: PastDate) => void; onClose: () => void }) {
  const q = useQuery({ queryKey: raffleNightsQueryKey(seriesId), queryFn: () => fetchRaffleNights(seriesId), staleTime: 60_000, retry: 1 });
  const nights = q.data?.kind === 'ok' ? pastNightsOf(q.data.read.nights, today) : [];
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = ref.current; if (el) el.scrollLeft = el.scrollWidth; }, [nights.length]);
  return (
    <V2Sheet open title="Past events" onClose={onClose} closeWord="Close" className="pst-sheet">
      <div data-testid="pst-events">
        {q.isPending && <LoadingShapes layout="tiles" testId="pst-loading" />}
        {(q.isError || q.data?.kind === 'refused') && (
          <div role="alert" data-testid="pst-error">
            <p className="pst-err">We could not load this.</p>
            <button type="button" className="pst-retry" onClick={() => void q.refetch()} data-testid="pst-retry">Try again</button>
          </div>
        )}
        {!q.isPending && !q.isError && q.data?.kind !== 'refused' && nights.length === 0 && <p className="pst-why" data-testid="pst-none">No past events yet.</p>}
        {nights.length > 0 && (
          <div className="pst-dates" ref={ref} data-testid="pst-dates">
            {nights.map((n) => {
              const w = dateWords(n.date);
              return w ? (
                <button key={n.occurrenceId} type="button" className="pst-old" data-testid="pst-old" data-date={n.date} onClick={() => onPick({ seriesId, date: n.date, occ: n.occurrenceId })}>
                  {w.dow}<b>{w.day}</b>{w.mon}
                </button>
              ) : null;
            })}
          </div>
        )}
      </div>
    </V2Sheet>
  );
}

/** NEW (raffle job 2). Real app: saved by a new organiser call; a failed save keeps the old answer and says so. */
function DidCome({ name, came: saved, scanned, viewOnly }: WinnerAsk & { viewOnly: boolean }) {
  const [came, setCame] = useState<boolean | null>(saved ?? null);
  if (scanned) return <div className="came" data-testid="pst-did-come"><p>{name} came.</p><small>Scanned at the door.</small></div>;
  return (
    <div className="came" data-testid="pst-did-come">
      <p>Did {name} come?</p>
      <div>
        <button type="button" disabled={viewOnly} aria-pressed={came === true} onClick={() => setCame(true)}>Yes</button>
        <button type="button" disabled={viewOnly} aria-pressed={came === false} onClick={() => setCame(false)}>No</button>
      </div>
      {viewOnly ? <small>View only: ask the owner.</small> : came !== null && <small role="status">Saved. You can change it.</small>}
    </div>
  );
}

interface WinnerAsk { name: string; came?: boolean; scanned?: boolean }
