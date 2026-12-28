// The two organiser raffle RPCs (admin PR #1576, not applied to prod: only reachable behind flags.organiserRaffleLive).
// Cast locally: the generated types do not know them yet and are never hand-edited.
//
// HARD STOP: setRaffleNight is called ONLY from the confirmation sheet's button (RaffleSheet). It must never be
// imported by a bulk, agent, effect or script path. raffleHardStop.test.ts pins that.

import { supabase } from '@/integrations/supabase/client';
import { batchLoader } from '@/lib/batchRpc';
import { parseRead, parseSet, type ReadResult, type SetResult } from './raffleModel';

type UntypedRpc = { rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message: string } | null }> };
const rpc = (fn: string, args: Record<string, unknown>) => (supabase as unknown as UntypedRpc).rpc(fn, args);

export const raffleNightsQueryKey = (seriesId: string) => ['organiser-raffle-nights', seriesId] as const;

export async function fetchRaffleNights(seriesId: string): Promise<ReadResult> {
  const { data, error } = await rpc('organiser_raffle_nights_v1', { p_series_id: seriesId });
  if (error) throw new Error(error.message);
  return parseRead(data);
}

const loadNights = batchLoader<string>(50, (ids) => rpc('organiser_raffle_nights_batch_v1', { p_series_ids: ids }));

/** The same read for a list of series: asked together, one call. */
export async function fetchRaffleNightsBatched(seriesId: string): Promise<ReadResult> {
  try {
    return parseRead(await loadNights(seriesId));
  } catch (e) {
    throw new Error((e as { message?: string } | null)?.message);
  }
}

/** Open (true) or close (false) one night. A thrown error means the answer is unknown: the sheet says Nothing changed and offers Try again. */
export async function setRaffleNight(occurrenceId: string, enabled: boolean): Promise<SetResult> {
  const { data, error } = await rpc('organiser_raffle_night_set_v1', { p_occurrence_id: occurrenceId, p_enabled: enabled });
  if (error) throw new Error(error.message);
  return parseSet(data);
}

/** Switch the raffle on or off for the whole series. Reads like the night write: an error means the answer is unknown.
 *  A named refusal (holds_locked_win, raffle_locked, view_only, ...) is thrown by its name, so the card can say why. */
export async function setRaffleSeries(seriesId: string, enabled: boolean): Promise<boolean> {
  const { data, error } = await rpc('organiser_raffle_series_set_v1', { p_series_id: seriesId, p_enabled: enabled });
  if (error) throw new Error(error.message);
  const o = data && typeof data === 'object' ? (data as { ok?: unknown; reason?: unknown }) : {};
  if (o.ok !== true && typeof o.reason === 'string') throw new Error(o.reason);
  return o.ok === true;
}

/** Choose who can win for the series. Resolves { ok, reason } (reason: not_authorised | view_only | audience_invalid | not_found | admin_set); an error throws. */
export async function setRaffleAudience(seriesId: string, audience: 'new_only' | 'anyone'): Promise<{ ok: boolean; reason?: string }> {
  const { data, error } = await rpc('organiser_raffle_audience_set_v1', { p_series_id: seriesId, p_audience: audience });
  // thrown as received: the onboarding gate reads the refusal's details
  if (error) throw error;
  const o = data && typeof data === 'object' ? (data as { ok?: unknown; reason?: unknown }) : {};
  return o.ok === true ? { ok: true } : { ok: false, reason: typeof o.reason === 'string' ? o.reason : undefined };
}

/** Refusal of one of the two per-night choices: ok, or a reason (raffle_locked, night_past, invalid_role, permission_denied, ...). A thrown error means the answer is unknown. */
export type ChoiceResult = { ok: true } | { ok: false; reason: string; /** The server's own words, when it raised the refusal. */ text?: string };
const choice = (data: unknown): ChoiceResult => {
  const o = data && typeof data === 'object' ? (data as { ok?: unknown; reason?: unknown; error?: unknown }) : {};
  if (o.ok === true) return { ok: true };
  return { ok: false, reason: typeof o.reason === 'string' ? o.reason : typeof o.error === 'string' ? o.error : 'unknown' };
};

// Prod raises these ("raffle_locked: ...", "permission_denied: ...") instead of returning ok:false: the reason leads the message.
const refusal = (message: string): ChoiceResult => {
  const m = /^([a-z_]+):\s*(.*)/.exec(message);
  if (!m) throw new Error(message);
  return { ok: false, reason: m[1], ...(m[2] ? { text: m[2] } : {}) };
};

/** Who can win on one night: null = Anyone. Owner only. */
export async function setRaffleNightRole(occurrenceId: string, role: 'leader' | 'follower' | null): Promise<ChoiceResult> {
  const { data, error } = await rpc('organiser_raffle_night_role_set_v1', { p_occurrence_id: occurrenceId, p_role: role });
  if (error) return refusal(error.message);
  return choice(data);
}

/** How many winners on one night, 1 to 10. Owner only. */
export async function setRaffleNightWinners(occurrenceId: string, count: number): Promise<ChoiceResult> {
  const { data, error } = await rpc('organiser_raffle_night_winners_set_v1', { p_occurrence_id: occurrenceId, p_count: count });
  if (error) return refusal(error.message);
  return choice(data);
}

/** The two choices of one night for RaffleBox. Opening or closing a night is not one of them: that stays with RaffleSheet's confirmation. */
export const nightChoices = { role: setRaffleNightRole, winners: setRaffleNightWinners } as const;

/** Lock (true) or unlock (false) the raffle of a whole event, so its organisers cannot change it. Admin only. */
export async function setRaffleLock(seriesId: string, locked: boolean): Promise<ChoiceResult> {
  const { data, error } = await rpc('admin_raffle_series_lock_set_v1', { p_series_id: seriesId, p_locked: locked });
  if (error) return refusal(error.message);
  return choice(data);
}

/** "Did they come?" on a past night. Only 'saved' is success; anything else, or an error, throws. */
export async function saveWinnerCame(winId: string, occurrenceId: string, came: boolean): Promise<void> {
  const { data, error } = await rpc('raffle_organiser_came_v1', { p_win_id: winId, p_occurrence_id: occurrenceId, p_came: came });
  if (error) throw new Error(error.message);
  if ((data as { status?: unknown } | null)?.status !== 'saved') throw new Error('raffle came: not saved');
}
