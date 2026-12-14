import type { QueryClient } from '@tanstack/react-query';
import { eventWorkspaceQueryKey } from '../../../shared/runCommands';
import { parseEventWorkspace, type EventWorkspace } from '../../../events/eventModel';
import { dateDetailQueryKey, organiserHomeQueryKey } from '../../../shared/selfServeApi';
import { ticketKeys } from '../../../tickets/ticketsApi';

/**
 * Data for the ev-c-* cases of the event fixture page (the cancel screens: ask, reason, cancelled, put back, cancel every coming date).
 * Each case starts from a normal page and the taps in eventCancelTaps.json (real app controls) bring up the frame. The frames that follow
 * a save (cancelled, back on, one-off cancelled) are walked through the save: cancelRpc answers the command locally and writes the state after it
 * into the cache (workspace, date detail, My events rows); a read stays pending, so nothing reaches a network.
 * Not covered: ev-c-cancelled-list, ev-c-one-list, ev-c-all-done (My events hides cancelled dates: R4EventsMatch nightsOf filters them out, so no
 * "Cancelled" tile or tag can show); ev-c-refund-all-ask, ev-c-refund-all-done, ev-c-refund-one-ask, ev-c-refund-one-done (the event page draws no refund block; R4NightRefund
 * is drawn only by the old R4Night page). ev-c-cancelled-owner and ev-c-one-cancelled show everything but that block.
 */
export const CANCEL_CASES = [
  'ev-c-ask-sold', 'ev-c-ask-nosales', 'ev-c-cancelled-owner', 'ev-c-cancelled-nosales', 'ev-c-cancelled-team', 'ev-c-back-on',
  'ev-c-one-why', 'ev-c-one-confirm', 'ev-c-one-confirm-noreason', 'ev-c-one-cancelled',
  'ev-c-all-ask', 'ev-c-all-ask-nosales',
] as const;
export type CancelCase = (typeof CANCEL_CASES)[number];
export const isCancelCase = (c: string): c is CancelCase => (CANCEL_CASES as readonly string[]).includes(c);
/** The frames the app cannot draw (cancelled dates are not listed on My events; the refund block is not on the event page). */
export const CANCEL_NOT_COVERED = ['ev-c-cancelled-list', 'ev-c-one-list', 'ev-c-all-done', 'ev-c-refund-all-ask', 'ev-c-refund-all-done', 'ev-c-refund-one-ask', 'ev-c-refund-one-done'] as const;

/** What eventFixture.tsx hands over (its own builders), so this file stays data only. */
export interface CancelCtx {
  BF: string; WS: string; FRIDAYS: string[]; userId: string | undefined;
  homeRow: (id: string, name: string, life: string, dates: string[]) => Record<string, unknown>;
  workspaceOf: (id: string, name: string, format: 'recurring' | 'one_off', dates: string[], life: string) => unknown;
  rows: { sun: unknown; xmas: unknown; past: unknown };
}

const ONE: ReadonlySet<CancelCase> = new Set(['ev-c-one-why', 'ev-c-one-confirm', 'ev-c-one-confirm-noreason', 'ev-c-one-cancelled']);
const NOSALES: ReadonlySet<CancelCase> = new Set(['ev-c-ask-nosales', 'ev-c-cancelled-nosales', 'ev-c-cancelled-team', 'ev-c-all-ask-nosales']);
const EVERY: ReadonlySet<CancelCase> = new Set(['ev-c-all-ask', 'ev-c-all-ask-nosales']);
export const isOneCancel = (c: CancelCase) => ONE.has(c);
/** The cancel-every-coming-date frames follow the existing ev-cancelall case: Thu 10 Dec (no "Did tonight happen?" question). */
export const cancelClock = (c: CancelCase) => (EVERY.has(c) ? '2026-12-10T12:00:00Z' : '2026-12-11T12:00:00Z');

/** Where the page starts: the one-off cases on their event page, the weekly "every" cases on the every tab; the rest on My events. */
export function cancelStart(c: CancelCase, ctx: Pick<CancelCtx, 'BF' | 'WS'>): string | null {
  if (ONE.has(c)) return ctx.WS;
  if (EVERY.has(c)) return `${ctx.BF}?tab=every`;
  return null;
}

/** The My events rows of a case (the one-off cases list Winter social). */
export function cancelRows(c: CancelCase, ctx: CancelCtx): unknown[] {
  if (ONE.has(c)) return [ctx.homeRow(ctx.WS, 'Winter social', 'live', ['2026-12-19']), ctx.rows.sun, ctx.rows.xmas, ctx.rows.past];
  return [ctx.homeRow(ctx.BF, 'Bachata Fridays', 'live', ctx.FRIDAYS), ctx.rows.sun, ctx.rows.xmas, ctx.rows.past];
}

/** The cancellation_reasons list of the one-off frame (ev-c-one-why), the key no_reason being "No reason". */
const REASONS = [
  { key: 'venue_closed', label: 'Venue closed' }, { key: 'venue_not_available', label: 'Venue not available' }, { key: 'teacher_unavailable', label: 'Teacher unavailable' },
  { key: 'bank_holiday', label: 'Bank holiday' }, { key: 'low_signups', label: 'Low signups' }, { key: 'no_reason', label: 'No reason' }, { key: 'other', label: 'Other' },
];

/** Seeds one case's reads on top of the base cache: the reasons list, tickets sold (12, or 0 for the no-sales / team frames), the role. */
export function seedCancel(qc: QueryClient, c: CancelCase, ctx: CancelCtx) {
  qc.setQueryData(['cancellation-reasons'], REASONS);
  const sold = NOSALES.has(c) ? 0 : 12;
  const sid = ONE.has(c) ? ctx.WS : ctx.BF;
  qc.setQueryData([...ticketKeys.summary('fx-org'), 'money'], { ok: true, types: [{ id: `${sid}-t1`, ticketsSold: sold, reserved: 0 }] });
  // "Team": a manager seat, not the owner (the money read is the owner's; the dates still cancel).
  if (c === 'ev-c-cancelled-team') {
    const home = qc.getQueryData<{ organisers: Array<{ role: string }> }>(organiserHomeQueryKey(ctx.userId));
    if (home) qc.setQueryData(organiserHomeQueryKey(ctx.userId), { ...home, organisers: home.organisers.map((o) => ({ ...o, role: 'manager' })) });
  }
}

/** Which dates a save has cancelled (occurrence ids), and the reason the page then shows. */
export interface CancelRpcState { cancelled: Set<string>; reason: string | null }
export const newCancelState = (): CancelRpcState => ({ cancelled: new Set(), reason: null });

/** The state after a save, written into the cache: workspace dates, each date's detail, and the My events tiles. */
function applyState(qc: QueryClient, c: CancelCase, state: CancelRpcState, ctx: CancelCtx) {
  const one = ONE.has(c);
  const sid = one ? ctx.WS : ctx.BF;
  const dates = one ? ['2026-12-19'] : ctx.FRIDAYS;
  const raw = ctx.workspaceOf(sid, one ? 'Winter social' : 'Bachata Fridays', one ? 'one_off' : 'recurring', dates, 'live') as { occurrences: Array<Record<string, unknown>> };
  raw.occurrences = raw.occurrences.map((o) => (state.cancelled.has(String(o.id)) ? { ...o, lifecycle_status: 'cancelled' } : o));
  qc.setQueryData<EventWorkspace>(eventWorkspaceQueryKey(sid), parseEventWorkspace(raw));
  dates.forEach((_, i) => {
    const id = `${sid}-${i}`;
    qc.setQueryData<Record<string, unknown> | undefined>(dateDetailQueryKey(id), (old) => (old ? { ...old, cancelled: state.cancelled.has(id), cancellationReason: state.cancelled.has(id) ? state.reason : null } : old));
  });
  const home = qc.getQueryData<{ organisers: Array<{ series: Array<Record<string, unknown>> }> }>(organiserHomeQueryKey(ctx.userId));
  if (home) {
    qc.setQueryData(organiserHomeQueryKey(ctx.userId), {
      ...home,
      organisers: home.organisers.map((o) => ({
        ...o,
        series: o.series.map((s) => {
          if (s.id !== sid) return s;
          const next = (s.next_dates as Array<Record<string, unknown>>).map((n) => (state.cancelled.has(String(n.occurrence_id)) ? { ...n, lifecycle_status: 'cancelled' } : n));
          return { ...s, next_dates: next, cancelled_upcoming_count: next.filter((n) => n.lifecycle_status === 'cancelled').length };
        }),
      })),
    });
  }
}

/**
 * Local answer to a cancel write (occurrence.cancel true / false, series.cancel_one_off): success, and the state after it is written into the cache.
 * Returns null for anything else (the stub's default applies: success for a command, a read stays pending).
 */
export function cancelRpc(c: CancelCase, fn: string, args: unknown, state: CancelRpcState, qc: QueryClient, ctx: CancelCtx): { data: unknown; error: null } | null {
  if (fn !== 'occurrence_command_p5' && fn !== 'series_command_p5') return null;
  const env = (args as { p_envelope?: { target?: { id?: string }; target_id?: string; command?: { kind?: string; payload?: { cancelled?: boolean; reason?: string } } } })?.p_envelope;
  const cmd = env?.command;
  const targetId = String(env?.target?.id ?? env?.target_id ?? '');
  if (cmd?.kind === 'series.cancel_one_off') {
    state.cancelled.add(`${ctx.WS}-0`); state.reason = cmd.payload?.reason ?? null;
  } else if (cmd?.kind === 'occurrence.cancel' && cmd.payload?.cancelled === false) {
    state.cancelled.delete(targetId);
  } else if (cmd?.kind === 'occurrence.cancel') {
    // The ids of the dates in a "cancel every coming" save are the occurrence ids the page sent; one save may carry several commands.
    state.cancelled.add(targetId); state.reason = cmd.payload?.reason ?? null;
  } else return null;
  applyState(qc, c, state, ctx);
  return { data: { ok: true, new_version: 8 }, error: null };
}
