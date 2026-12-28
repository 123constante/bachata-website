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
