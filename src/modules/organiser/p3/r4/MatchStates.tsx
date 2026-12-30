import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { useOwnerCommand } from '../../shared/useOwnerCommand';
import { ORGANISER_HOME_KEY } from '../../shared/selfServeApi';
import { lifecycleCommand, newIdempotencyKey, type OwnerCommand } from '../../shared/seriesCommands';
import { resumeOrLive } from '../../shared/resumeRun';
import { commandErrorMessage, selfServeErrorCopy } from '../../shared/selfServeErrors';
import { eventWorkspaceQueryKey, useEventWorkspace, useSendOnce } from '../../shared/runCommands';
import { ownerWeeklyRule } from '../../shared/eventState';
import { dayChangeCommand } from '../../events/eventModel';
import { londonTodayKey } from '@/lib/londonDate';
import { batchLoader } from '@/lib/batchRpc';
import { supabase } from '@/integrations/supabase/client';
import { useP3Home } from '../data/useP3Data';
import { TEACH, againPath, mayTeach } from '../new/course/nextrun/teachAgain';

/*
 * My events, new blocks behind flag organiserMatchEventPage: Paused, Live again, Finished, Removed.
 * Words from docs/briefs/ev-shell-w3.md. Every rule is scoped under .r4me (r4EventsMatch.css).
 */

/** Words carried in router state, read once into component state, then dropped from history (as RemovedToast does). */
export function useCarriedWords(on: boolean): { finished: string | null; removed: string | null; removedDay: string | null; clearFinished: () => void; clearRemoved: () => void } {
  const location = useLocation();
  const navigate = useNavigate();
  const [finished, setFinished] = useState<string | null>(null);
  const [removed, setRemoved] = useState<string | null>(null);
  const [removedDay, setRemovedDay] = useState<string | null>(null);
  const st = location.state as { p3Finished?: unknown; p3Toast?: unknown; p3RemovedDay?: unknown } | null;
  const day = typeof st?.p3RemovedDay === 'string' && st.p3RemovedDay ? st.p3RemovedDay : null;
  const fin = typeof st?.p3Finished === 'string' && st.p3Finished ? st.p3Finished : null;
  const toast = typeof st?.p3Toast === 'string' && st.p3Toast.trim() ? st.p3Toast : null;
  useEffect(() => {
    if (!on || (!fin && !toast)) return;
    if (fin) setFinished(fin);
    if (toast) setRemoved(toast);
    if (day) setRemovedDay(day);
    navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [on, fin, toast, day, navigate, location.pathname, location.search]);
  return { finished, removed, removedDay, clearFinished: () => setFinished(null), clearRemoved: () => { setRemoved(null); setRemovedDay(null); } };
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
function useRestart(seriesId: string, onDone: () => void, store: RestartStore, ended = false) {
  const cmd = useOwnerCommand(seriesId);
  const qc = useQueryClient();
  const send = async () => {
    if (cmd.isPending) return;
    store.setError(seriesId, null);
    try {
      const run = (command: OwnerCommand, idempotencyKey: string) => cmd.mutateAsync({ targetId: seriesId, version: null, command, idempotencyKey });
      // An ended series goes through series.resume_run (puts the weekly rule back); set_lifecycle live is its fallback, under its own key.
      if (ended) await resumeOrLive(run, { resume: store.keyFor(seriesId), live: store.keyFor(`${seriesId}:live`) });
      else await run(lifecycleCommand('live'), store.keyFor(seriesId));
      store.done(seriesId);
      store.done(`${seriesId}:live`);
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
  const r = useRestart(id, onLive, store, true);
  const navigate = useNavigate();
  const { data } = useP3Home();
  const page = data?.organisers.find((o) => o.series.some((s) => s.id === id));
  const again = mayTeach(page) && page?.series.find((s) => s.id === id)?.format === 'course';
  return (
    <div className="r4me-block r4me-fin" data-testid="r4me-finished">
      <span className="r4me-finpill">Finished</span>
      <p className="r4me-fintitle">{name} has finished</p>
      {r.error && <p className="r4me-berr" role="alert" data-testid="r4me-restart-error">{r.error}</p>}
      {again && (
        <>
          <button type="button" className="r4me-badd" onClick={() => navigate(againPath(id))} data-testid="next-entry">{TEACH.button}</button>
          <p className="p3-note">{TEACH.line}</p>
        </>
      )}
      {canRestart && <button type="button" className="r4me-bout" disabled={r.busy} onClick={() => void r.send()} data-testid="r4me-restart">Make it live again</button>}
      {!again && <button type="button" className="r4me-badd" onClick={onAdd} data-testid="r4me-fin-add">Add an event</button>}
      <button type="button" className="r4me-btext" onClick={onPast} data-testid="r4me-fin-past">See past events</button>
    </div>
  );
}

export function RemovedBlock({ text }: { text: string }) {
  return <div className="r4me-block r4me-removed" role="status" data-testid="r4me-removed">{text}</div>;
}

const DAY_MS = 86400000;
const isoOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/**
 * The "Last night" note's one rule: a LIVE weekly series (one weekday, every week) whose repeat ends on a date that is today or
 * later. `last` is the last rule-weekday date on or before `until_date` (rule Thursday, until a Friday: that Thursday), and it
 * must not be past. Null = no note. Shared by the note and by the grouping in R4EventsMatch.
 */
function lastNightOf(s: { format: string | null; recurrence_rule: unknown; lifecycle_status?: string | null }, today: string): { until: string; last: string; weekday: number } | null {
  if (s.lifecycle_status !== 'live') return null;
  const rule = s.recurrence_rule as { end?: { kind?: string; date?: string } } | null | undefined;
  const until = rule?.end?.kind === 'until_date' && typeof rule.end.date === 'string' ? rule.end.date : null;
  const weekday = ownerWeeklyRule(s)?.weekdays[0];
  if (!until || typeof weekday !== 'number' || until < today) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(until);
  if (!m) return null;
  const ms = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const last = isoOf(ms - ((new Date(ms).getUTCDay() - weekday + 7) % 7) * DAY_MS);
  return last < today ? null : { until, last, weekday };
}

type UntypedRpc = { rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: unknown }> };
const loadRepeatRule = batchLoader<string>(200, (ids) =>
  (supabase as unknown as UntypedRpc).rpc('organiser_series_repeat_rules_batch_v1', { p_series_ids: ids }));

/** Under the workspace key, so every save that reloads the workspace reloads this too. */
export const repeatRuleQueryKey = (seriesId: string) => [...eventWorkspaceQueryKey(seriesId), 'repeat-rule'] as const;

/**
 * Ids of the listed series that should carry the note (the home read has no repeat rule). Off = none read.
 * The ids are the home list's live weekly series, so format and state are already known here.
 */
export function useEndingSeries(ids: string[], on: boolean): ReadonlySet<string> {
  const today = londonTodayKey();
  const reads = useQueries({ queries: ids.map((id) => ({ queryKey: repeatRuleQueryKey(id), queryFn: () => loadRepeatRule(id) as Promise<{ recurrence_rule?: unknown }>, enabled: on })) });
  // `enabled: false` still returns a warm cache (the event page fills the same key), so "off" must be said here too.
  return useMemo(() => new Set(on ? ids.filter((id, i) => { const r = reads[i]?.data; return !!r && !!lastNightOf({ format: 'recurring', lifecycle_status: 'live', recurrence_rule: r.recurrence_rule }, today); }) : []), [ids, on, reads, today]);
}

/**
 * "Last night" note: a live weekly series whose repeat ends on a date that is today or later. "Keep it going" sends the same
 * repeat command the Every tab sends (end: none), once per tap. The note stays until the save succeeds, then the reads reload.
 */
export function LastNightNote({ id, label }: { id: string; label: (iso: string) => string | null }) {
  const ws = useEventWorkspace(id);
  const send = useSendOnce(id);
  const keyRef = useRef<string | null>(null);
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const s = ws.data?.series;
  const night = s ? lastNightOf(s, londonTodayKey()) : null;
  if (!s || !night) return null;
  const weekday = night.weekday;
  const text = label(night.last);
  if (!text) return null;
  const keep = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const base = dayChangeCommand(s.recurrence_rule, weekday);
      const command = { ...base, payload: { ...base.payload, end: { kind: 'none' } } };
      keyRef.current ??= newIdempotencyKey();
      await send(command, s.version, keyRef.current);
      keyRef.current = null;
      await ws.refetch();
    } catch (e) {
      setError(commandErrorMessage(e));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  return (
    <div className="r4me-lastnote" data-testid="r4me-lastnote">
      <b>Last night: {text}</b>
      {error && <p className="r4me-berr" role="alert" data-testid="r4me-lastnote-error">{error}</p>}
      <button type="button" className="r4me-lastlink" disabled={busy} aria-busy={busy || undefined} onClick={() => void keep()} data-testid="r4me-keep">Keep it going</button>
    </div>
  );
}
