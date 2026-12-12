import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { useOwnerCommand } from '../../shared/useOwnerCommand';
import { ORGANISER_HOME_KEY } from '../../shared/selfServeApi';
import { lifecycleCommand, newIdempotencyKey } from '../../shared/seriesCommands';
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

/** One idempotency key and one error per series, held in R4EventsMatch so they survive the blocks remounting (Top is defined in its render body). */
export interface RestartStore { keyFor: (id: string) => string; done: (id: string) => void; errors: Record<string, string>; setError: (id: string, msg: string | null) => void }
export function useRestartStore(): RestartStore {
  const keys = useRef(new Map<string, string>());
  const [errors, setErrors] = useState<Record<string, string>>({});
  return useMemo(() => ({
    keyFor: (id) => { let k = keys.current.get(id); if (!k) { k = newIdempotencyKey(); keys.current.set(id, k); } return k; },
    done: (id) => { keys.current.delete(id); },
    errors,
    setError: (id, msg) => setErrors((e) => { if (msg === null) { if (!(id in e)) return e; const n = { ...e }; delete n[id]; return n; } return { ...e, [id]: msg }; }),
  }), [errors]);
}

/** The same command the event page sends for "live again" (set_lifecycle to live). The key is kept until a success, so a retry after a lost reply replays instead of being refused. Any failure reloads the home read. */
function useRestart(seriesId: string, onDone: () => void, store: RestartStore) {
  const cmd = useOwnerCommand(seriesId);
  const qc = useQueryClient();
  const send = async () => {
    if (cmd.isPending) return;
    store.setError(seriesId, null);
    try {
      await cmd.mutateAsync({ targetId: seriesId, version: null, command: lifecycleCommand('live'), idempotencyKey: store.keyFor(seriesId) });
      store.done(seriesId);
      onDone();
    } catch (e) {
      store.setError(seriesId, selfServeErrorCopy(e).message);
      void qc.invalidateQueries({ queryKey: ORGANISER_HOME_KEY });
    }
  };
  return { send, busy: cmd.isPending, error: store.errors[seriesId] ?? null };
}

export function PausedBlock({ id, name, oneOff, canRestart, onLive, store }: { id: string; name: string; oneOff: boolean; canRestart: boolean; onLive: () => void; store: RestartStore }) {
  const r = useRestart(id, onLive, store);
  return (
    <div className="r4me-block r4me-paused" data-testid="r4me-paused">
      <p className="r4me-btitle">{name} is paused</p>
      <p className="r4me-bline">{oneOff ? 'Dancers cannot see it or buy tickets.' : 'Dancers cannot see your coming dates or buy tickets.'}</p>
      {r.error && <p className="r4me-berr" role="alert" data-testid="r4me-restart-error">{r.error}</p>}
      {canRestart && <button type="button" className="r4me-bmain" aria-busy={r.busy || undefined} onClick={() => void r.send()} data-testid="r4me-restart">Start it again</button>}
    </div>
  );
}

export function LiveAgainLine() {
  return <p className="r4me-liveagain" role="status" data-testid="r4me-live-again"><b>Event is live again</b></p>;
}

export function FinishedBlock({ id, name, canRestart, onLive, onAdd, onPast, store }: { id: string; name: string; canRestart: boolean; onLive: () => void; onAdd: () => void; onPast: () => void; store: RestartStore }) {
  const r = useRestart(id, onLive, store);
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
