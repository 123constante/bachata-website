// Extra date on a repeating event (slice S3a): pure rules plus the one send. No screen here.
// Server side: owner_add_date_v1 (live on prod). The caller keeps the SAME idempotency key
// for a retry of the same form, and makes a NEW key whenever the form changes.

import { supabase } from '@/integrations/supabase/client';
import { fullDate } from './dateWords';
import { envelope, overrideCommand, setTimeCommand, addDateCommand } from './seriesCommands';
import type { CommandEnvelope, OwnerCommand, OverridePatch } from './seriesCommands';
import { isNetworkFailure, isVersionConflict } from './selfServeErrors';
import type { SeriesWorkspace } from './seriesModel';

export type AddDateButton = { show: false } | { show: true; blocked: string | null };

const FINISHED = 'This event has finished, so its dates can\u2019t change here. Ask the Bachata Calendar team.';
const PAUSED = 'Make the event live again to add a date.';
const CAP = 'You have 10 extra dates coming up. Remove one or wait until one has passed.';

/** `today` is accepted for the screens that pass it; the rules need none (the server judges past dates). */
export function addDateButton(ws: SeriesWorkspace, _today?: string): AddDateButton {
  const s = ws.series;
  if (s.format === 'festival' || s.format === 'course' || s.festival_id) return { show: false };
  // In prod an ended series has no recurrence_rule; several dates still mean it was a repeating event.
  if (!s.recurrence_rule) {
    return s.lifecycle_status === 'ended' && ws.dates.length > 1 ? { show: true, blocked: FINISHED } : { show: false };
  }
  const status = s.lifecycle_status;
  if (status === 'draft' || status === 'pending_review' || status === 'rejected' || status === 'removed') return { show: false };
  if (status === 'ended' || status === 'archived' || status === 'cancelled') return { show: true, blocked: FINISHED };
  if (status === 'paused') return { show: true, blocked: PAUSED };
  if (typeof ws.extra_coming === 'number' && typeof ws.extra_cap === 'number' && ws.extra_coming >= ws.extra_cap) {
    return { show: true, blocked: CAP };
  }
  return { show: true, blocked: null };
}

export interface AddDateArgs {
  seriesId: string;
  date: string;
  version: number | null;
  key: string;
  /** Set only when the time was changed; London HH:MM as the set_time callers send it. */
  time?: { start: string; end: string | null } | null;
  /** Only the changed keys. */
  override?: OverridePatch | null;
}

export interface AddDateRpcArgs {
  p_envelope: CommandEnvelope;
  p_date_commands: OwnerCommand[];
}

export function addDateRequest(a: AddDateArgs): AddDateRpcArgs {
  const commands: OwnerCommand[] = [];
  if (a.time) commands.push(setTimeCommand(a.time.start, a.time.end));
  if (a.override && Object.keys(a.override).length > 0) commands.push(overrideCommand(a.override));
  return { p_envelope: envelope(a.seriesId, a.version, addDateCommand(a.date), a.key), p_date_commands: commands };
}

type AddDateAction = 'open' | 'bring_back' | 'retry' | 'sign_in' | 'add';
export interface AddDateProblem {
  line: string;
  action: AddDateAction;
  occurrenceId?: string;
}

const msgOf = (e: unknown): string => {
  if (typeof e === 'string') return e;
  const m = e && typeof e === 'object' ? (e as { message?: unknown }).message : null;
  return typeof m === 'string' ? m.trim() : '';
};

export function addDateProblem(error: unknown, date: string): AddDateProblem {
  const m = msgOf(error);
  const taken = m.match(/date_taken: ([0-9a-fA-F-]{36}) (scheduled|cancelled)/);
  if (taken) {
    return taken[2] === 'scheduled'
      ? { line: `${fullDate(date)} already has a date.`, action: 'open', occurrenceId: taken[1] }
      : { line: `${fullDate(date)} is cancelled.`, action: 'bring_back', occurrenceId: taken[1] };
  }
  if (/^past_date/.test(m) || /series\.add_date on a past date is admin-only/.test(m)) {
    return { line: 'That day has passed. Pick today or later.', action: 'add' };
  }
  if (/series\.add_date on an ended series is admin-only/.test(m)) return { line: FINISHED, action: 'add' };
  if (/date_cap: this series already has/.test(m)) {
    return { line: 'Not added. You already have 30 dates coming up. Your changes are kept.', action: 'add' };
  }
  if (m.includes('no_sessions_for_time_override')) {
    return { line: 'Not added. This date has no set times to change. Your changes are kept.', action: 'add' };
  }
  if (m.includes('date_cap_extra')) return { line: 'Not added. You already have 10 extra dates coming up. Your changes are kept.', action: 'add' };
  if (m.includes('date_too_far')) return { line: 'Not added. Pick a day within the next 12 months. Your changes are kept.', action: 'add' };
  if (isVersionConflict(error)) {
    return { line: 'Not added. Someone else just changed this event. Your changes are kept. Check them, then tap Add again.', action: 'add' };
  }
  const status = error && typeof error === 'object' ? (error as { status?: unknown }).status : null;
  if (status === 401 || /authentication_required|jwt|no session|not signed in|auth session missing/i.test(m)) {
    return { line: 'Not added. You were signed out. Your changes are kept.', action: 'sign_in' };
  }
  if (isNetworkFailure(error)) return { line: 'Not added. No signal. Your changes are kept.', action: 'retry' };
  return { line: 'Not added. Something went wrong. Your changes are kept.', action: 'retry' };
}

export interface AddDateResult {
  ok: boolean;
  occurrence_id: string | null;
  new_version: number | null;
  occurrence_version: number | null;
  idempotent_replay: boolean;
}

// owner_add_date_v1 is not in the generated Database type; one string-named boundary, as teamRpcApi does.
type UntypedRpc = {
  rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

export async function sendAddDate(args: AddDateRpcArgs): Promise<AddDateResult> {
  const { data, error } = await (supabase as unknown as UntypedRpc).rpc('owner_add_date_v1', { ...args });
  if (error) throw error;
  const d = (data ?? {}) as Record<string, unknown>;
  const n = (v: unknown) => (typeof v === 'number' ? v : null);
  return {
    ok: d.ok === true,
    occurrence_id: typeof d.occurrence_id === 'string' ? d.occurrence_id : null,
    new_version: n(d.new_version),
    occurrence_version: n(d.occurrence_version),
    idempotent_replay: d.idempotent_replay === true,
  };
}
