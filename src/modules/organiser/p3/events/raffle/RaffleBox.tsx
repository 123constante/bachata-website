// The one raffle box of the whole-event view: the series switch and who can win (SeriesSwitchCard), the lock (admin), and the
// next event's role and winners (admin or owner). One picked date keeps its own RaffleSheet; nothing here opens or closes a date.
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { formatKeyDayLabel, londonTodayKey } from '@/lib/londonDate';
import { nightChoices, raffleNightsQueryKey, setRaffleLock, type ChoiceResult } from './raffleApi';
import { NOT_SAVED, SeriesSwitchCard, UNLOCK_FIRST, boxLine, useRaffleNights } from './RaffleParts';
import { courseStop, courseWinnerLine, raffleClassOf, type RaffleNight, type RaffleRead } from './raffleModel';
import '../../r4/raffleTimeline.css';

const ROLES = [[null, 'Anyone'], ['leader', 'Leaders'], ['follower', 'Followers']] as const;
const WIDE = { width: '100%', minHeight: 48, borderRadius: 15, border: '1px solid #8a7d71', background: '#fff', color: '#1d0a03', fontSize: 16, fontWeight: 600 } as const;
const off = (v: boolean) => ({ opacity: v ? 0.5 : 1 });

/** One save at a time: a second tap while it runs sends nothing. Resolves true when it is in and the raffle has been read again. */
export function useBoxSave(seriesId: string) {
  const qc = useQueryClient();
  const going = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async (call: () => Promise<ChoiceResult>): Promise<boolean> => {
    if (going.current) return false;
    going.current = true;
    setBusy(true); setError(null);
    try {
      const r = await call();
      if ('reason' in r) setError(boxLine(r.text ? `${r.reason}: ${r.text}` : r.reason));
      await qc.invalidateQueries({ queryKey: raffleNightsQueryKey(seriesId) });
      return r.ok;
    } catch {
      setError(NOT_SAVED);
      return false;
    } finally { going.current = false; setBusy(false); }
  };
  return { busy, error, save };
}

function LockControl({ seriesId, locked }: { seriesId: string; locked: boolean }) {
  const { busy, error, save } = useBoxSave(seriesId);
  return (
    <div className="in" data-testid="raffle-lock">
      <p className="lbl">Lock (admin only)</p>
      <p className="mut" style={{ fontSize: 14, marginBottom: 8 }}>{locked ? 'Locked. The organiser cannot change the raffle.' : 'Not locked. The organiser can change the raffle.'}</p>
      <button type="button" style={{ ...WIDE, ...off(busy) }} disabled={busy} onClick={() => void save(() => setRaffleLock(seriesId, !locked))} data-testid="raffle-lock-go">
        {busy ? <>Saving&hellip;</> : locked ? 'Unlock the raffle' : 'Lock the raffle'}
      </button>
      {error && <p className="erm" role="alert" data-testid="raffle-lock-error">{error}</p>}
    </div>
  );
}

function NextNight({ seriesId, n, locked, isAdmin, isCourse }: { seriesId: string; n: RaffleNight; locked: boolean; isAdmin: boolean; isCourse: boolean }) {
  const { busy, error, save } = useBoxSave(seriesId);
  const saved = n.winnersCount ?? 1;
  // What was chosen and not saved yet: a failed save keeps it.
  const [chosen, setChosen] = useState<number | null>(null);
  const winners = chosen ?? saved;
  const dis = busy || locked;
  const step = (by: number) => setChosen(Math.min(10, Math.max(1, winners + by)));
  return (
    <div className="in" data-testid="raffle-next">
      <p className="lbl">{isCourse ? 'Class 1' : 'Next event'}: {formatKeyDayLabel(n.date) ?? n.date}</p>
      {!isCourse && <p className="mut" style={{ fontSize: 14, marginBottom: 8 }}>These two are for this date only.</p>}
      {locked && isAdmin && <p className="mut" style={{ marginBottom: 8 }} data-testid="raffle-next-locked">{UNLOCK_FIRST}</p>}
      {n.winnerRole !== 'absent' && (
        <div role="group" aria-label="Leader or follower can win" style={{ marginBottom: 12 }}>
          <p style={{ fontSize: 15, marginBottom: 4 }}>Leader or follower can win</p>
          <div className="yn">
            {ROLES.map(([v, word]) => (
              <button key={word} type="button" style={{ fontSize: 15, padding: 0, minWidth: 0 }} aria-pressed={n.winnerRole === v} disabled={dis} data-testid={`raffle-role-${v ?? 'anyone'}`}
                onClick={() => { if (v !== n.winnerRole) void save(() => nightChoices.role(n.occurrenceId, v)); }}>{word}</button>
            ))}
          </div>
        </div>
      )}
      {!isCourse && <p style={{ fontSize: 15, marginBottom: 4 }}>How many winners</p>}
      {!isCourse && <div style={{ display: 'grid', gridTemplateColumns: '64px 1fr 64px', alignItems: 'center' }}>
        <button type="button" style={{ ...WIDE, ...off(dis || winners <= 1) }} aria-label="One less" disabled={dis || winners <= 1} onClick={() => step(-1)}>&minus;</button>
        <b style={{ textAlign: 'center', fontSize: 24 }} data-testid="raffle-winners-n">{winners}</b>
        <button type="button" style={{ ...WIDE, ...off(dis || winners >= 10) }} aria-label="One more" disabled={dis || winners >= 10} onClick={() => step(1)}>+</button>
      </div>}
      {!isCourse && winners !== saved && (
        <button type="button" style={{ ...WIDE, marginTop: 8, background: '#1d0a03', color: '#fff', ...off(dis) }} disabled={dis} data-testid="raffle-winners-save"
          onClick={() => void save(() => nightChoices.winners(n.occurrenceId, winners)).then((ok) => { if (ok) setChosen(null); })}>{busy ? <>Saving&hellip;</> : 'Save winners'}</button>
      )}
      {error && <p className="erm" role="alert" style={{ marginTop: 6 }} data-testid="raffle-next-error">{error}</p>}
    </div>
  );
}

/** The next date (today or later) that has the raffle on and no finished draw. */
const nextNight = (read: RaffleRead): RaffleNight | null => {
  const today = londonTodayKey();
  return read.nights.filter((n) => n.date >= today && n.raffleOn && (n.chip === 'open' || n.chip === 'locked')).sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;
};

export function RaffleBox({ seriesId, isAdmin }: { seriesId: string; isAdmin: boolean }) {
  const q = useRaffleNights(seriesId);
  if (q.isPending) return <p className="nb-chips" role="status" data-testid="raffle-box-loading">Loading the raffle...</p>;
  if (q.isError) {
    return (
      <div className="rtl-o" style={{ minHeight: 0, padding: 16 }} data-testid="raffle-box-error">
        <p role="alert" style={{ marginBottom: 8 }}>We couldn&rsquo;t load the raffle. Nothing was changed.</p>
        <button type="button" style={WIDE} onClick={() => void q.refetch()}>Try again</button>
      </div>
    );
  }
  // Not a member of this event: no box at all.
  if (q.data.kind === 'refused') return null;
  const { read } = q.data;
  const { isCourse, free, all } = q;
  const found = isAdmin || read.role === 'owner' ? nextNight(read) : null;
  const classOne = isCourse && all ? raffleClassOf(all) : null;
  const stop = isCourse && all && read.seriesEnabled && !free ? courseStop(all, classOne, free) : null;
  const next = isCourse && (free || stop || found?.winnerRole === 'absent') ? null : found;
  const line = stop ?? courseWinnerLine(classOne);
  return (
    <section className="rtl-o" aria-label="Raffle" style={{ minHeight: 0, padding: 0, marginTop: 16, border: '1px solid #e4dbd2', borderRadius: 8, overflow: 'hidden' }} data-testid="raffle-box">
      <SeriesSwitchCard seriesId={seriesId} box unlocks={isAdmin} />
      {isCourse && line && <div className="in" data-testid="raffle-course-line"><p className="mut">{line}</p></div>}
      {next && <NextNight key={next.occurrenceId} seriesId={seriesId} n={next} locked={read.adminLocked} isAdmin={isAdmin} isCourse={isCourse} />}
      {isAdmin && <LockControl seriesId={seriesId} locked={read.adminLocked} />}
    </section>
  );
}
