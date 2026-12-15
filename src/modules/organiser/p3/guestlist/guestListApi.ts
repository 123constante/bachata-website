import { supabase } from '@/integrations/supabase/client';
import { parseRead, type GuestCounts, type GuestRead, type GuestTab } from './guestListModel';

/*
 * The organiser guest-list RPCs of admin #1577 (NOT applied to prod until the owner says so). The generated types do not
 * have them yet, so the client is cast locally (do not hand-edit src/integrations/supabase/types.ts). Every call is
 * behind flags.organiserGuestListLive: nothing here runs while it is off.
 */
type Resp = PromiseLike<{ data: unknown; error: { message: string } | null }>;
const rpc = (fn: string, args: Record<string, unknown>): Resp => (supabase as unknown as { rpc(f: string, a: Record<string, unknown>): Resp }).rpc(fn, args);

export type Outcome = { ok: true; changed?: boolean; counts?: GuestCounts } | { ok: false; reason: string };

const asOutcome = (raw: unknown): Outcome => {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  if (r.ok !== true) return { ok: false, reason: typeof r.reason === 'string' ? r.reason : 'unknown' };
  const c = r.counts && typeof r.counts === 'object' ? (r.counts as Record<string, unknown>) : null;
  return { ok: true, changed: typeof r.changed === 'boolean' ? r.changed : undefined, counts: c ? { names: Number(c.names) || 0, inCount: Number(c.in) || 0, placesLeft: null } : undefined };
};

async function call(fn: string, args: Record<string, unknown>): Promise<unknown> {
  const { data, error } = await rpc(fn, args);
  if (error) throw new Error(error.message);
  return data;
}

export async function readNight(occurrenceId: string, tab: GuestTab, query: string, limit: number): Promise<GuestRead> {
  return parseRead(await call('organiser_guest_list_night_v1', { p_occurrence_id: occurrenceId, p_view: tab === 'door' ? 'door' : 'names', p_query: query.trim() || null, p_limit: limit, p_offset: 0 }));
}
export const setNight = async (occurrenceId: string, enabled: boolean, capacity: number | null, cutoff: string | null): Promise<Outcome> =>
  asOutcome(await call('organiser_guest_list_set_night_v1', { p_occurrence_id: occurrenceId, p_enabled: enabled, p_capacity_max: capacity, p_cutoff_time: cutoff }));
export type PriceKey = 'regular_party_price' | 'guest_list_party_price' | 'regular_class_party_price' | 'guest_list_class_party_price';
export interface SeriesPrices extends Record<PriceKey, number | null> { description: string }

/** The series' guest_list_config (prices + note). Owner screens only; a refused read throws so the sheet can say so. */
export async function readPrices(seriesId: string): Promise<SeriesPrices> {
  const { data, error } = await (supabase as unknown as { from(t: string): { select(c: string): { eq(k: string, v: string): { maybeSingle(): Resp } } } })
    .from('event_series_p5').select('guest_list_config').eq('id', seriesId).maybeSingle();
  if (error) throw new Error(error.message);
  const c = ((data as { guest_list_config?: unknown } | null)?.guest_list_config ?? {}) as Record<string, unknown>;
  const n = (k: string): number | null => (typeof c[k] === 'number' && Number.isFinite(c[k] as number) ? (c[k] as number) : null);
  return {
    regular_party_price: n('regular_party_price'), guest_list_party_price: n('guest_list_party_price'),
    regular_class_party_price: n('regular_class_party_price'), guest_list_class_party_price: n('guest_list_class_party_price'),
    description: typeof c.description === 'string' ? c.description : '',
  };
}
/** Owner only. The patch holds ONLY the changed keys; the RPC raises on a bad value, so this maps the message to a reason. */
export async function setPrices(seriesId: string, patch: Record<string, number | string | null>): Promise<Outcome> {
  try {
    await call('organiser_guest_list_prices_set_v1', { p_series_id: seriesId, p_patch: patch });
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? (/^([a-z_]+):/.exec(e.message)?.[1] ?? 'unknown') : 'unknown' };
  }
}
export const addName = async (occurrenceId: string, name: string, everyWeek: boolean): Promise<Outcome> =>
  asOutcome(await call('organiser_guest_list_add_v1', { p_occurrence_id: occurrenceId, p_first_name: name, p_every_week: everyWeek }));
export const removeName = async (entryId: string, occurrenceId: string): Promise<Outcome> =>
  asOutcome(await call('organiser_guest_list_remove_v1', { p_entry_id: entryId, p_occurrence_id: occurrenceId }));
export const restoreName = async (entryId: string, occurrenceId: string): Promise<Outcome> =>
  asOutcome(await call('organiser_guest_list_restore_v1', { p_entry_id: entryId, p_occurrence_id: occurrenceId }));
export const checkIn = async (entryId: string, occurrenceId: string): Promise<Outcome> =>
  asOutcome(await call('organiser_check_in_guest_v1', { p_entry_id: entryId, p_occurrence_id: occurrenceId }));
export const undoCheckIn = async (entryId: string, occurrenceId: string): Promise<Outcome> =>
  asOutcome(await call('organiser_undo_check_in_guest_v1', { p_entry_id: entryId, p_occurrence_id: occurrenceId }));

export type ScanOutcome = { ok: true; firstName: string; alreadyIn: boolean; counts?: GuestCounts } | { ok: false; reason: string; firstName?: string };
export async function scan(occurrenceId: string, token: string): Promise<ScanOutcome> {
  const r = (await call('organiser_guest_list_scan_v1', { p_occurrence_id: occurrenceId, p_qr_token: token })) as Record<string, unknown> | null;
  if (!r || r.ok !== true) return { ok: false, reason: typeof r?.reason === 'string' ? r.reason : 'unknown', firstName: typeof r?.first_name === 'string' ? r.first_name : undefined };
  return { ok: true, firstName: String(r.first_name ?? ''), alreadyIn: r.already_in === true, counts: asOutcome(r).ok ? (asOutcome(r) as { counts?: GuestCounts }).counts : undefined };
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
/** A QR may hold the bare token or a link that ends in it. */
export const tokenOf = (raw: string): string | null => UUID.exec(raw)?.[0].toLowerCase() ?? null;
