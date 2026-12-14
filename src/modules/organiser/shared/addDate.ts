// Extra date on a repeating event (slice S3a): pure rules plus the one send. No screen here.
// Server side: owner_add_date_v1 (live on prod). The caller keeps the SAME idempotency key
// for a retry of the same form, and makes a NEW key whenever the form changes.

import { supabase } from '@/integrations/supabase/client';
import { fullDate } from './dateWords';
import { envelope, overrideCommand, addDateCommand } from './seriesCommands';
import type { WireSession } from './programmeModel';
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
  /** The COMPLETE session set of the date (programmeModel.buildPayload), only when a session was touched. */
  sessions?: WireSession[] | null;
  /** Only the changed keys. */
  override?: OverridePatch | null;
  /** One-night online ticket prices, only those that differ from the usual. At most 10 go. */
  prices?: { ticketTypeId: string; pence: number }[] | null;
}

/** owner_add_date_v1 takes this one extra item beside the occurrence commands; it is not a general owner command. */
interface NightPriceItem { kind: 'ticket.night_price'; payload: { ticket_type_id: string; price_pence: number } }
interface ProgrammeItem { kind: 'occurrence.set_programme'; payload: { sessions: WireSession[] } }
type DateItem = OwnerCommand | NightPriceItem | ProgrammeItem;
export interface AddDateRpcArgs {
  p_envelope: CommandEnvelope;
  p_date_commands: DateItem[];
}

export function addDateRequest(a: AddDateArgs): AddDateRpcArgs {
  const commands: DateItem[] = [];
  if (a.sessions && a.sessions.length > 0) commands.push({ kind: 'occurrence.set_programme', payload: { sessions: a.sessions } });
  if (a.override && Object.keys(a.override).length > 0) commands.push(overrideCommand(a.override));
  for (const p of (a.prices ?? []).slice(0, 10)) commands.push({ kind: 'ticket.night_price', payload: { ticket_type_id: p.ticketTypeId, price_pence: p.pence } });
  return { p_envelope: envelope(a.seriesId, a.version, addDateCommand(a.date), a.key), p_date_commands: commands };
}

export type PenceResult = { ok: true; pence: number } | { ok: false; line: string };
/** Typed money to whole pence with no float maths. "8" and "8.50" pass; empty, 0, letters and a third decimal do not. */
export function parsePence(text: string): PenceResult {
  const t = text.trim().replace(/^\u00a3/, '');
  if (t === '') return { ok: false, line: 'Enter a price, like 8 or 8.50.' };
  if (/^\d+\.\d{3,}$/.test(t)) return { ok: false, line: 'Use at most 2 decimal places, like 8.50.' };
  const m = t.match(/^(\d{1,7})(?:\.(\d{1,2}))?$/);
  if (!m) return { ok: false, line: 'Use numbers only, like 8 or 8.50.' };
  const pence = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
  if (pence < 1) return { ok: false, line: 'The price must be more than \u00a30.' };
  if (pence > 1000000) return { ok: false, line: 'The most you can set is \u00a310,000.' };
  return { ok: true, pence };
}
const poundsText = (pence: number) => (pence % 100 === 0 ? String(pence / 100) : (pence / 100).toFixed(2));
/** "\u00a38" or "\u00a38.50". */
export const penceLabel = (pence: number) => `\u00a3${poundsText(pence)}`;
/** What a price field starts with. */
export const penceField = poundsText;

const PRICE_REFUSAL: Record<string, string> = {
  not_owner_or_admin: 'Not added. You can\u2019t change prices on this event. Your changes are kept.',
  wrong_night: 'Not added. That ticket isn\u2019t for this event. Your changes are kept.',
  not_night_ticket: 'Not added. That ticket\u2019s price can\u2019t change for one date. Your changes are kept.',
  night_past: 'Not added. This date is in the past, so its price can\u2019t be set. Your changes are kept.',
  not_paid_ticket: 'Not added. Only a paid ticket can have its own price. Your changes are kept.',
  invalid_price: 'Not added. That price isn\u2019t allowed. Use \u00a30.01 to \u00a310,000. Your changes are kept.',
  not_found: 'Not added. That ticket was not found. Reload the page, then try again. Your changes are kept.',
  invalid_payload: 'Not added. The price could not be read. Check it, then tap Add again. Your changes are kept.',
};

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
  const refused = m.match(/^(not_owner_or_admin|wrong_night|not_night_ticket|night_past|not_paid_ticket|invalid_price|not_found|invalid_payload): ticket\.night_price/);
  if (refused) return { line: PRICE_REFUSAL[refused[1]], action: 'add' };
  if (/^night_cancelled: ticket\.night_price/.test(m)) return { line: 'Not added. The price could not be set because this date was cancelled. Your changes are kept.', action: 'add' };
  if (/^command_failed: ticket\.night_price/.test(m)) return { line: 'Not added. The price could not be set. Your changes are kept. Tap Add again.', action: 'retry' };
  if (/^invalid_payload: owner_add_date_v1 ticket\.night_price payload/.test(m)) return { line: PRICE_REFUSAL.invalid_payload, action: 'add' };
  if (/^(invalid_payload: (session |programme_incomplete|a programme id|a date holds at most|the programme of this date would span)|programme_incomplete|permission_denied: (programme|session \d+ (carries a key|type is admin-only)))/.test(m) || /date_time_session_has_people|people_remove names/.test(m)) return { line: 'Not added. These session changes can\u2019t be saved. Tap Back to the usual times, then Add. Your changes are kept.', action: 'add' };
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
