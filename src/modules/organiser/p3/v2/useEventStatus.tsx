import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import type { EventWorkspace } from '../../events/eventModel';
import { endRunCommand, stopRepeatingCommand } from '../../events/eventModel';
import { useOrganiserHome } from '../../events/eventsApi';
import { ORGANISER_HOME_KEY } from '../../shared/selfServeApi';
import { lifecycleCommand, seriesRemoveCommand } from '../../shared/seriesCommands';
import { londonTodayKey } from '@/lib/londonDate';
import { flags } from '@/lib/featureFlags';
import { removeBlocked, removePlan } from '../data/eventPage';
import { pauseRanNothing } from '../data/pauseError';
import { P3_PATHS } from '../shell/paths';
import { useCancelReasons } from '../screens/CancelEventSheet';
import type { WriteStep } from './editorModel';
import type { OnSave } from './WhenSheet';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { pillOf } from './EventShell';
import { StopRepeatSheet, bookedLine } from './TypeTools';
import { CancelAllSheet, DayTicketOrders, DraftSheet, EndSheet, PauseSheet, PauseUntilSheet, RemoveBlockedSheet, RemoveSheet, StatusMovesSheet, TakeOffSheet, canOpenDayOrders, type AdminMove } from './EventStatusSheets';
import { pauseNights, pausedToast, seriesRuleDay, weekdayName, type SoldState, type TonightAnswer } from './eventStatusModel';
import './eventStatus.css';

/** The server's own reason for refusing an admin, in plain words; null = use the shared message. */
const plainRefusal = (raw: string | undefined, today: string): string | null => {
  const m = raw ?? '';
  return /^publish_blocked:\s*\S/.test(m) ? m.replace(/^publish_blocked:\s*/, '').replace(/^./, (c) => c.toUpperCase()) : removeBlocked(m, today);
};

/** What a status command reports back. `ended` (weekly End only): true = the run ended, false = only the end date was set. */
export interface StatusResult { ok: boolean; error: string | null; ended?: boolean }

const STATUS_LINK = {
  weekly: (name: string) => `Not running ${name} any more? End it here.`,
  other: 'Pause or end it',
  removed: 'Removed from your events.',
  failed: 'Not saved. Try again.',
  noSignal: 'Not saved. Your choices are still here.',
} as const;

/** The refusals of series.remove that swap the sheet for Remove blocked. */
const isBlocked = (m: string | null | undefined): boolean => !!m && (/series_has_sales/.test(m) || /ending it needs an admin/.test(m));

type Open = 'moves' | 'draft' | 'off' | 'stop' | 'end' | 'pause' | 'cancelall' | 'remove' | 'blocked' | null;

interface Props {
  ws: EventWorkspace;
  weekly: boolean;
  /** Weekday word, e.g. Thursday (weekly only). */
  day?: string;
  saveNow: OnSave;
  busy?: boolean;
  /** Weekly End: the existing EveryBody.endDo (last night or '', tonight's answer). */
  onEnd?: (last: string, answer: TonightAnswer | null) => Promise<StatusResult>;
  /** Weekly Cancel all: the existing EveryBody.cancelEventDo. */
  onCancelAll?: (reason: string) => Promise<StatusResult>;
  /** Weekly: how many coming nights Cancel all would cancel (same rows as EveryBody.cancelEventDo). */
  cancellable?: number;
  sold?: { state: 'loading' | 'error' | 'ready'; count: number; retry: () => void };
  onOpenTickets?: () => void;
  /** The admin bar's status sheet: every move from one place, no quiet link. */
  admin?: { onClose: () => void };
}

/**
 * The quiet link that replaces the End card (flag organiserMatchEventPage, live series), the five status sheets and the
 * commands behind them. Shows nothing to a contributor, or while the organiser list loads.
 */
export function EventStatus(p: Props) {
  const { ws } = p;
  const s = ws.series;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const home = useOrganiserHome();
  const reasons = useCancelReasons();
  const { isAdmin } = useIsAdmin();
  const [open, setOpen] = useState<Open>(p.admin ? 'moves' : null);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<string>('');
  const [working, setWorking] = useState(false);
  const [dayOrders, setDayOrders] = useState(false);
  const [pauseFail, setPauseFail] = useState<{ text: string; network: boolean } | null>(null);
  const saving = useRef(false);

  const allowed = (home.data?.organisers ?? []).some((o) => (o.role === 'owner' || o.role === 'manager') && o.series.some((x) => x.id === s.id));
  // An admin counts as owner (owner click 2026-12-28).
  if (!allowed && !isAdmin) return null;

  const today = londonTodayKey();
  const name = s.name ?? '';
  const day = p.day ?? '';
  const busy = !!p.busy || working;
  const plan = removePlan(ws, today, null);
  const dates = (ws.dates ?? []).map((d) => ({ date: d.occurrence_date, cancelled: d.lifecycle_status === 'cancelled' }));

  const reasonLabel = (reasons.data ?? []).find((r) => /^no reason$/i.test(r.label))?.label ?? null;
  const reasonsReady = !!reasonLabel;
  const soldRaw = p.sold;
  const sold: SoldState = !soldRaw || soldRaw.state === 'error' || reasons.isError || (reasons.data && !reasonsReady) ? { kind: 'failed' }
    : soldRaw.state === 'loading' || !reasons.data ? { kind: 'loading' } : { kind: 'known', count: soldRaw.count };
  const retrySold = () => { soldRaw?.retry(); void reasons.refetch(); };

  const close = () => { setOpen(null); setError(null); setPauseFail(null); p.admin?.onClose(); };
  // What Close, the backdrop and Escape do: nothing while a save runs, so its refusal is seen.
  const dismiss = () => { if (!saving.current) close(); };
  const show = (to: Open) => { setError(null); setOpen(to); };
  const booked = bookedLine(ws, today);
  // A course must keep its schedule while it runs: the server refuses to stop it.
  const repeats = !!s.recurrence_rule && s.format !== 'course';
  const done = (to: string, state?: Record<string, unknown>) => {
    // An admin has no My events to go to: stay, the page re-reads the event.
    if (isAdmin) { close(); return; }
    // Leave first: the workspace refetch (started by useV2Save) must never render the archived pop-up on this page.
    navigate(to, state ? { state } : undefined);
    void qc.invalidateQueries({ queryKey: ORGANISER_HOME_KEY, refetchType: 'none' });
  };
  const run = async (go: () => Promise<StatusResult>, after: (r: StatusResult) => Promise<void> | void) => {
    setError(null);
    setWorking(true);
    saving.current = true;
    try {
      const r = await go();
      if (r.ok) await after(r);
      else if (isBlocked(r.error) && open === 'remove') { setBlocked(r.error ?? ''); setOpen('blocked'); }
      else setError(r.error ?? STATUS_LINK.failed);
    } finally { saving.current = false; setWorking(false); }
  };
  const step = (part: string, command: WriteStep['command']): WriteStep => ({ part, target: 'series', id: s.id, version: s.version, command, order: 1 });
  const send = async (part: string, command: WriteStep['command']): Promise<StatusResult> => {
    if (!isAdmin) {
      const r = await p.saveNow([step(part, command)], [], part, { noUndo: true });
      return { ok: r.ok, error: r.error };
    }
    // A refusal ran nothing, so the next try is a new command; a lost signal keeps its key for the retry.
    const r = await p.saveNow([step(part, command)], [], part, { noUndo: true, ranNothing: (raw) => !raw.network });
    return { ok: r.ok, error: r.ok ? null : r.raw?.network ? STATUS_LINK.noSignal : plainRefusal(r.raw?.text, today) ?? r.error };
  };

  const pause = () => run(() => send('Paused', lifecycleCommand('paused')), () => done(P3_PATHS.events));
  /** Pause until a date (flag pauseUntil): ONE command carrying back_on (null = Not sure yet). The chosen date lives in the sheet, so no refusal loses it. */
  const pauseUntil = async (backOn: string | null) => {
    if (working) return;
    setPauseFail(null);
    setWorking(true);
    saving.current = true;
    try {
      // W10: the editor's own toast unmounts with the page; the words ride to the events list (p3Toast), shown there once.
      const r = await p.saveNow([step('Paused', lifecycleCommand('paused', { backOn }))], [], isAdmin ? pausedToast(backOn) : 'Paused', { noUndo: true, quiet: !isAdmin, ranNothing: pauseRanNothing });
      if (r.ok) done(P3_PATHS.events, { p3Toast: pausedToast(backOn) });
      else setPauseFail(r.raw ?? { text: '', network: false });
    } finally { saving.current = false; setWorking(false); }
  };
  const nights = pauseNights(ws.dates, s.removed_dates ?? [], today);
  const end = (pick: { last: string | null; answer: TonightAnswer | null }) => run(
    () => (p.weekly && p.onEnd ? p.onEnd(pick.last ?? '', pick.answer) : send('Ended', endRunCommand(pick.answer))),
    (r) => {
      if (p.weekly && pick.last && r.ended === false) return done(P3_PATHS.events);
      return done(P3_PATHS.events, { p3Finished: s.id });
    },
  );
  const cancelAll = () => run(
    () => (p.onCancelAll && reasonLabel ? p.onCancelAll(reasonLabel) : Promise.resolve({ ok: false, error: STATUS_LINK.failed })),
    () => done(P3_PATHS.events),
  );
  const remove = (answer: TonightAnswer | null) => {
    const rp = removePlan(ws, today, answer);
    if (!rp.command) return undefined;
    return run(() => send('Removed', rp.command as WriteStep['command']), () => done(P3_PATHS.events, rp.stays ? { p3Finished: s.id } : { p3Toast: STATUS_LINK.removed, p3RemovedDay: day }));
  };

  const move = (m: AdminMove) => {
    if (m === 'live') void run(() => send('It is live', lifecycleCommand('live')), close);
    else show(m);
  };
  const stop = async (keep: string[]) => {
    saving.current = true;
    try { return await send('It no longer repeats', stopRepeatingCommand(keep)); } finally { saving.current = false; }
  };

  return (
    <>
      {open === 'moves' && <StatusMovesSheet status={s.lifecycle_status} word={pillOf(s.lifecycle_status, false)?.word ?? 'Not known'} repeats={repeats} error={error} busy={busy} onMove={move} onClose={dismiss} />}
      {open === 'off' && (
        <TakeOffSheet ended={s.lifecycle_status === 'ended'} tonight={plan.tonight} booked={booked} error={error} busy={busy} onClose={dismiss}
          onKeepPast={(a) => void run(() => send('Taken off the site', seriesRemoveCommand(a)), close)}
          onHide={() => void run(() => send('Taken off the site', lifecycleCommand('archived')), close)} />
      )}
      {open === 'draft' && isAdmin && <DraftSheet seriesId={s.id} paused={s.lifecycle_status === 'paused'} error={error} busy={busy} onClose={dismiss}
        onDraft={() => { if (!busy) void run(() => send('Back to draft', lifecycleCommand('draft')), close); }} />}
      {open === 'stop' && <StopRepeatSheet ws={ws} today={today} onClose={dismiss} onStop={stop} />}
      {!p.admin && <button type="button" className="evs-quiet" data-testid="evs-link" onClick={() => { setError(null); setOpen('end'); }}>
        {p.weekly ? STATUS_LINK.weekly(name) : STATUS_LINK.other}
      </button>}
      {open === 'end' && (
        <EndSheet ws={ws} name={name} weekly={p.weekly} tonight={plan.tonight} paused={s.lifecycle_status === 'paused'} dates={dates} today={today} weekday={day} ruleDay={seriesRuleDay(s, day)} error={error} busy={busy}
          onClose={dismiss} onConfirm={(pick) => void end(pick)} onPause={() => { setError(null); setOpen('pause'); }}
          onCancelAll={() => { if (p.weekly && p.cancellable === 0) { setError(`No coming ${day}s to cancel.`); return; } setError(null); setOpen('cancelall'); }} onRemove={() => show(p.admin ? 'off' : 'remove')} onStop={isAdmin && !p.admin && repeats ? () => show('stop') : undefined} />
      )}
      {open === 'pause' && !flags.pauseUntil && <PauseSheet name={name} error={error} busy={busy} onClose={dismiss} onConfirm={() => void pause()} />}
      {open === 'pause' && flags.pauseUntil && (
        <PauseUntilSheet name={name} nights={nights} today={today} busy={busy} failure={pauseFail} onClose={dismiss}
          onConfirm={(b) => void pauseUntil(b)} onSeeDates={() => { close(); navigate(P3_PATHS.eventDates(s.id)); }}
          onSeeTickets={canOpenDayOrders() ? () => { setOpen(null); setError(null); setPauseFail(null); setDayOrders(true); } : undefined} onClearFailure={() => setPauseFail(null)} />
      )}
      {dayOrders && <DayTicketOrders seriesId={s.id} onClose={() => { setDayOrders(false); p.admin?.onClose(); }} />}
      {open === 'cancelall' && (
        <CancelAllSheet name={name} weekday={day} sold={sold} error={error} busy={busy} onClose={dismiss} onRetrySold={retrySold}
          onSeeBuyers={() => p.onOpenTickets?.()} onConfirm={() => void cancelAll()} />
      )}
      {open === 'remove' && <RemoveSheet name={name} stays={plan.stays} tonight={plan.tonight} error={error} busy={busy} onClose={dismiss} onConfirm={(a) => void remove(a)} />}
      {open === 'blocked' && (
        <RemoveBlockedSheet name={name} message={blocked} today={today} soldCount={p.sold?.state === 'ready' ? p.sold.count : null} onClose={dismiss}
          onSeeBuyers={() => p.onOpenTickets?.()} />
      )}
    </>
  );
}
