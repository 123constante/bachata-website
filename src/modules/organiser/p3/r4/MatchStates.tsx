import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useOwnerCommand } from '../../shared/useOwnerCommand';
import { lifecycleCommand } from '../../shared/seriesCommands';
import { selfServeErrorCopy } from '../../shared/selfServeErrors';

/*
 * My events, new blocks behind flag organiserMatchEventPage: Paused, Live again, Finished, Removed.
 * Words from docs/briefs/ev-shell-w3.md. Every rule is scoped under .r4me (r4EventsMatch.css).
 */

/** Words carried in router state, read once into component state, then dropped from history (as RemovedToast does). */
export function useCarriedWords(on: boolean): { finished: string | null; removed: string | null; clearFinished: () => void } {
  const location = useLocation();
  const navigate = useNavigate();
  const [finished, setFinished] = useState<string | null>(null);
  const [removed, setRemoved] = useState<string | null>(null);
  const st = location.state as { p3Finished?: unknown; p3Toast?: unknown } | null;
  const fin = typeof st?.p3Finished === 'string' && st.p3Finished ? st.p3Finished : null;
  const toast = typeof st?.p3Toast === 'string' && st.p3Toast.trim() ? st.p3Toast : null;
  useEffect(() => {
    if (!on || (!fin && !toast)) return;
    if (fin) setFinished(fin);
    if (toast) setRemoved(toast);
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [on, fin, toast, navigate, location.pathname, location.search]);
  return { finished, removed, clearFinished: () => setFinished(null) };
}

/** The same command the event page sends for "live again" (set_lifecycle to live). Refreshes the home read on success. */
function useRestart(seriesId: string, onDone: () => void) {
  const cmd = useOwnerCommand(seriesId);
  const [error, setError] = useState<string | null>(null);
  const send = async () => {
    if (cmd.isPending) return;
    setError(null);
    try {
      await cmd.mutateAsync({ targetId: seriesId, version: null, command: lifecycleCommand('live') });
      onDone();
    } catch (e) {
      setError(selfServeErrorCopy(e).message);
    }
  };
  return { send, busy: cmd.isPending, error };
}

export function PausedBlock({ id, name, oneOff, canRestart, onLive }: { id: string; name: string; oneOff: boolean; canRestart: boolean; onLive: () => void }) {
  const r = useRestart(id, onLive);
  return (
    <div className="r4me-block r4me-paused" data-testid="r4me-paused">
      <p className="r4me-btitle">{name} is paused</p>
      <p className="r4me-bline">{oneOff ? 'Dancers cannot see it or buy tickets.' : 'Dancers cannot see your coming dates or buy tickets.'}</p>
      {r.error && <p className="r4me-berr" role="alert" data-testid="r4me-restart-error">{r.error}</p>}
      {canRestart && <button type="button" className="r4me-bmain" disabled={r.busy} onClick={() => void r.send()} data-testid="r4me-restart">Start it again</button>}
    </div>
  );
}

export function LiveAgainLine() {
  return <p className="r4me-liveagain" role="status" data-testid="r4me-live-again"><b>Event is live again</b></p>;
}

export function FinishedBlock({ id, name, canRestart, onLive, onAdd, onPast }: { id: string; name: string; canRestart: boolean; onLive: () => void; onAdd: () => void; onPast: () => void }) {
  const r = useRestart(id, onLive);
  return (
    <div className="r4me-block r4me-fin" data-testid="r4me-finished">
      <span className="r4me-finpill">Finished</span>
      <p className="r4me-fintitle">{name} has finished</p>
      {r.error && <p className="r4me-berr" role="alert" data-testid="r4me-restart-error">{r.error}</p>}
      {canRestart && <button type="button" className="r4me-bout" disabled={r.busy} onClick={() => void r.send()} data-testid="r4me-restart">Make it live again</button>}
      <button type="button" className="r4me-badd" onClick={onAdd} data-testid="r4me-fin-add">Add an event</button>
      <button type="button" className="r4me-btext" onClick={onPast} data-testid="r4me-fin-past">See past events</button>
    </div>
  );
}

export function RemovedBlock({ text }: { text: string }) {
  return <div className="r4me-block r4me-removed" role="status" data-testid="r4me-removed">{text}</div>;
}
