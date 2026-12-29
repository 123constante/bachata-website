// Venue rows (get_public_venues_list_v4) -> what the venues screen shows. The one mapping, for the page and the
// server. No React and no clock: today's London date comes in as a key.
import { isRealDateKey } from '@/lib/londonDate';
import type { PublicVenueListItem } from '@/services/venuePublicService';
import type { VenueArea, VenueEventDay, VenueFace } from './VenuesScreen';

// Postcode district -> compass area. WC/EC plus the W1/SW1 districts read as
// Central; the SW3/5/6/7/10 Chelsea-Fulham belt reads as West to a Londoner,
// the rest of SW as South.
const WEST_SW = new Set([3, 5, 6, 7, 10]);
function areaOf(postcode: string | null): VenueArea {
  const m = (postcode ?? '').trim().toUpperCase().match(/^([A-Z]{1,2})(\d{1,2})/);
  if (!m) return 'Elsewhere';
  const letters = m[1];
  const num = parseInt(m[2], 10);
  if (letters === 'WC' || letters === 'EC') return 'Central';
  if (letters === 'W') return num === 1 ? 'Central' : 'West';
  if (letters === 'SW') return num === 1 ? 'Central' : WEST_SW.has(num) ? 'West' : 'South';
  if (letters === 'N' || letters === 'NW') return 'North';
  if (letters === 'SE') return 'South';
  if (letters === 'E') return 'East';
  return 'Elsewhere';
}

const hhmm = (time: string | null | undefined) => time?.match(/^\d{2}:\d{2}/)?.[0] ?? null;

// Soonest first. On one day a timed event comes before one with no time yet, so the card can show a time.
const bySoonest = (a: VenueEventDay, b: VenueEventDay) =>
  a.date.localeCompare(b.date) || (a.time ?? '99').localeCompare(b.time ?? '99') || a.name.localeCompare(b.name);

/** The week's events; none left (or the server does not send them yet): the one next event. Past dates never show. */
function eventsOf(v: PublicVenueListItem, today: string): VenueEventDay[] {
  const current = (e: VenueEventDay) => isRealDateKey(e.date) && e.date >= today;
  const week = (v.week_events ?? [])
    .map((e) => ({ date: e.date, time: hhmm(e.time), name: e.name ?? '' }))
    .filter(current)
    .sort(bySoonest);
  if (week.length > 0 || !v.next_event_iso) return week;
  // next_event_iso is London wall-clock text: cut, never parsed as UTC.
  return [{ date: v.next_event_iso.slice(0, 10), time: hhmm(v.next_event_iso.slice(11)), name: v.next_event_name ?? '' }].filter(current);
}

export function venueFaces(rows: readonly PublicVenueListItem[], today: string): VenueFace[] {
  return rows.map((v) => {
    // The minutes are a walk only for a local station: for an airport they are travel time, so no walk line.
    const walkable = !v.nearest_station_mode || v.nearest_station_mode === 'metro';
    return {
      key: v.id,
      name: v.name,
      href: `/venue-entity/${v.slug || v.id}`,
      photo: v.cover_image || null,
      area: areaOf(v.postcode),
      station: walkable ? v.nearest_station || null : null,
      minutes: v.nearest_station_minutes ?? null,
      events: eventsOf(v, today),
      usualDays: v.day_pattern ?? [],
    };
  });
}

/** The areas sentence under the London list. */
export const ABOUT_LONDON = 'Bachata venues across Central, North, East, South and West London, from Vauxhall and Soho to Hammersmith and Hackney.';

// Whole days only: a date key becomes a day number, so no clock or time zone is read here.
export const dayNo = (key: string) => { const p = key.slice(0, 10).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5; };
const minutesOf = (time: string | null) => (time ? +time.slice(0, 2) * 60 + +time.slice(3, 5) : 0);

/** One line of "Coming up": a venue on one event day. */
export type VenueRow = { v: VenueFace; e: VenueEventDay; day: number; sort: number };
const bySoon = (a: VenueRow, b: VenueRow) => a.sort - b.sort || b.v.events.length - a.v.events.length || a.v.name.localeCompare(b.v.name);
export const byName = (a: VenueFace, b: VenueFace) => a.name.localeCompare(b.name);

/** One row per venue per event day (two events on one day: the earlier one), soonest first. */
export function upcomingRows(venues: readonly VenueFace[], today: string): VenueRow[] {
  const t = dayNo(today);
  const rows: VenueRow[] = [];
  for (const v of venues) {
    const seen = new Set<number>();
    for (const e of v.events) {
      const d = dayNo(e.date);
      if (d < t || seen.has(d)) continue;
      seen.add(d);
      rows.push({ v, e, day: d, sort: d * 1440 + minutesOf(e.time) });
    }
  }
  return rows.sort(bySoon);
}

/** Every venue once, in the order the screen shows them: soonest event first, then the quiet ones by name. */
export function venuesInScreenOrder(venues: readonly VenueFace[], today: string): VenueFace[] {
  const busy = new Set(upcomingRows(venues, today).map((r) => r.v));
  return [...busy, ...venues.filter((v) => !busy.has(v)).sort(byName)];
}

/** "5 minutes walk to Vauxhall station". No station: no line. */
export function walkLine(v: VenueFace): string | null {
  if (!v.station) return null;
  const s = `${v.station.replace(/\s+station$/i, '')} station`;
  return v.minutes == null ? `Near ${s}` : `${v.minutes} ${v.minutes === 1 ? 'minute' : 'minutes'} walk to ${s}`;
}
