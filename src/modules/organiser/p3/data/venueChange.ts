import { supabase } from '@/integrations/supabase/client';
import { londonTodayKey, londonWallClockNowIso } from '@/lib/londonDate';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { fetchDateDetailBatched } from '@/modules/organiser/shared/selfServeApi';

/**
 * The two RPCs behind "Change the venue?" and "Your flyer is hidden" (admin: organiser_venue_change_check_v1, a read,
 * and event_flyer_is_right_v1). A reply that cannot be read is a failed check, never "nobody has a place".
 */
export type VenueTarget = { seriesId: string } | { occurrenceId: string };

export interface VenuePeople {
  /** Emailed about the change. */
  holders: number;
  /** On the guest list: no contact, the organiser tells them. */
  guestList: number;
  /** `holders` when the dates with their own venue move too. */
  holdersAll: number;
  ownVenueDates: number;
}

const CHECK_MS = 12_000;
const args = (t: VenueTarget) => ('seriesId' in t ? { p_series_id: t.seriesId } : { p_occurrence_id: t.occurrenceId });
const targetId = (t: VenueTarget): string => ('seriesId' in t ? t.seriesId : t.occurrenceId);

async function check(target: VenueTarget, venueId: string | null): Promise<Record<string, unknown>> {
  let timer = 0;
  const late = new Promise<never>((_, no) => { timer = window.setTimeout(() => no(new Error('venue_check_timeout')), CHECK_MS); });
  try {
    const ask = supabase.rpc('organiser_venue_change_check_v1', { ...args(target), ...(venueId ? { p_venue_id: venueId } : {}) });
    const { data, error } = await Promise.race([ask, late]);
    if (error) throw error;
    const r = data as Record<string, unknown> | null;
    if (!r || typeof r !== 'object' || r.ok !== true) throw new Error('venue_check_refused');
    return r;
  } finally { window.clearTimeout(timer); }
}

const whole = (v: unknown): number => {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 0) throw new Error('venue_check_unreadable');
  return v;
};

/** Who holds a place on what would change. Throws when it is not known. */
export async function checkVenuePeople(target: VenueTarget, venueId: string | null): Promise<VenuePeople> {
  const r = await check(target, venueId);
  return { holders: whole(r.holders), guestList: whole(r.guest_list), holdersAll: whole(r.holders_all), ownVenueDates: whole(r.own_venue_dates) };
}

export const hiddenFlyerKey = (target: VenueTarget) => ['organiser-hidden-flyer', targetId(target)] as const;
/** The flyer dancers do not see since the venue changed, or null when nothing is hidden. */
export async function fetchHiddenFlyer(target: VenueTarget): Promise<string | null> {
  const r = await check(target, null);
  return r.flyer_hidden === true && typeof r.flyer_url === 'string' && r.flyer_url ? r.flyer_url : null;
}

/** "This flyer is right": dancers see it again. */
export async function sendFlyerIsRight(target: VenueTarget): Promise<void> {
  const { data, error } = await supabase.rpc('event_flyer_is_right_v1', args(target));
  if (error) throw error;
  if ((data as { ok?: unknown } | null)?.ok !== true) throw new Error('flyer_is_right_refused');
}

/** The most dates one save can carry beside the event itself (event_command_batch_p5 takes 100). */
const MAX_DATES = 99;
export interface OwnVenueDate { id: string; version: number; venueId: string | null }
/** Its start has passed. The stored start is the London clock written as UTC (ADR-002), so it is compared with that clock, never with Date.now(). */
const startedInLondon = (start: string): boolean => start.slice(0, 19).replace(' ', 'T') <= londonWallClockNowIso();
/**
 * The coming dates that have their own venue, other than `venueId` (the new one), with that venue (Undo puts it back).
 * Counted as organiser_venue_change_check_v1 counts them. Throws unless there are exactly `shown` of them: the save
 * must move the dates the sheet counted, never another number.
 */
export async function readOwnVenueDates(ws: Pick<EventWorkspace, 'dates'>, shown: number, venueId: string | null): Promise<OwnVenueDate[]> {
  const today = londonTodayKey();
  const coming = (d: EventWorkspace['dates'][number]) => (d.materialised_start_utc ? !startedInLondon(d.materialised_start_utc) : d.occurrence_date >= today);
  const rows = ws.dates.filter((d) => coming(d) && d.lifecycle_status !== 'cancelled' && d.override_keys.includes('venue_id'));
  if (rows.length < shown || shown > MAX_DATES) throw new Error('own_venue_dates_differ');
  const details = await Promise.all(rows.map((d) => fetchDateDetailBatched(d.id)));
  const own = rows.map((d, i) => ({ id: d.id, version: d.version, venueId: details[i].venueOverride })).filter((d) => d.venueId !== venueId);
  if (own.length !== shown) throw new Error('own_venue_dates_differ');
  return own;
}
