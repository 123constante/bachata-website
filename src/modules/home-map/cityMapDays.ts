// Pure day/pin model for the city map: rows in, ten days of pins and cards out.
// Wall-clock times are read as stored; `today` and `nowMin` are the city's own.
import { addDaysToKey } from '@/lib/londonDate';
import { groupPinsByLocation, isOnCityMap } from './mapListDerivations';
import {
  endMinutes,
  formatSplitTimes,
  startMinutes,
  type MapEvent,
} from './mapTypes';

const DAY_COUNT = 10;

/** In-app path: the screen uses router links, so never the event's own subdomain. */
const eventPath = (e: MapEvent) => `/event/${e.event_id}?occurrenceId=${e.occurrence_id}`;

interface CityCard {
  id: string;
  name: string;
  time: string;
  cancelled: boolean;
  flyer: string | null;
  href: string;
}

interface CityPin {
  key: string;
  venue: string;
  lat: number;
  lng: number;
  /** every event here is cancelled */
  off: boolean;
  events: CityCard[];
}

interface CityDay {
  key: string;
  pins: CityPin[];
}

export interface CityMapDays {
  days: CityDay[];
  openingKey: string;
  /** Only when all ten days are empty: the first night after them. */
  later: { key: string; href: string } | null;
  centre: [number, number] | null;
}

interface Args {
  today: string;
  nowMin: number;
  citySlug: string;
}

/** Minutes past the event's own midnight at which it ends; null when unknown. */
function endsAt(e: MapEvent): number | null {
  const end = endMinutes(e);
  const start = startMinutes(e);
  if (end == null) return null;
  return start != null && end < start ? end + 1440 : end;
}

/** 24-hour wall clock, as drawn: "14:00-21:00". */
const range = (start: string | null, end: string | null) =>
  [start, end].filter(Boolean).join('\u2013');

const times = (e: MapEvent) =>
  formatSplitTimes(e)
    ? `Class ${range(e.class_start, e.class_end)} \u00b7 Party ${range(e.party_start, e.party_end)}`
    : range(e.start_time?.slice(11, 16) ?? null, e.end_time?.slice(11, 16) ?? null);

const card = (e: MapEvent): CityCard => ({
  id: e.occurrence_id,
  name: e.name,
  time: times(e),
  cancelled: e.is_cancelled,
  flyer: e.cover_image_url,
  href: eventPath(e),
});

function pinsFor(rows: MapEvent[]): CityPin[] {
  const ordered = [...rows].sort((a, b) => (startMinutes(a) ?? 1440) - (startMinutes(b) ?? 1440));
  return groupPinsByLocation(ordered).map((g) => {
    // Two venues at one spot sit a few metres apart, as on the home map.
    const off = g.offsetIndex * 0.00025;
    return {
      // Venue + place, not an occurrence, so the choice survives a day change.
      key: `${g.venueName ?? ''}|${g.lat.toFixed(4)},${g.lng.toFixed(4)}`,
      venue: g.venueName ?? g.area ?? 'Venue not listed',
      lat: g.lat + off,
      lng: g.lng + off,
      off: g.members.every((m) => m.is_cancelled),
      events: g.members.map(card),
    };
  });
}

const median = (ns: number[]) => [...ns].sort((a, b) => a - b)[Math.floor(ns.length / 2)];

export function cityMapDays(rows: MapEvent[], { today, nowMin, citySlug }: Args): CityMapDays {
  const onMap = rows.filter((e) => isOnCityMap(e, citySlug) && e.lat != null && e.lng != null);
  const yesterday = addDaysToKey(today, -1);
  // Last night's party that is still running counts as today.
  const stillOn = onMap.filter(
    (e) => e.instance_date === yesterday && (endsAt(e) ?? 0) - 1440 > nowMin,
  );

  const days: CityDay[] = Array.from({ length: DAY_COUNT }, (_, i) => {
    const key = addDaysToKey(today, i);
    let own = onMap.filter((e) => e.instance_date === key);
    // A later end date (festival, party past midnight) outranks the end time.
    const running = (e: MapEvent) =>
      (e.end_time?.slice(0, 10) ?? '') > today || (endsAt(e) ?? Infinity) > nowMin;
    // A festival has one row per day under one id: list it once.
    const listed = new Set(stillOn.map((e) => e.occurrence_id));
    if (i === 0)
      own = [...stillOn, ...own.filter((e) => running(e) && !listed.has(e.occurrence_id))];
    return { key, pins: pinsFor(own) };
  });

  const lastKey = days[DAY_COUNT - 1].key;
  const next = days.some((d) => d.pins.length)
    ? undefined
    : onMap
        .filter((e) => !e.is_cancelled && (e.instance_date ?? '') > lastKey)
        .sort((a, b) => (a.instance_date as string).localeCompare(b.instance_date as string))[0];

  // The centre comes from this city's own rows (a null city_slug is not proof).
  const home = onMap.filter((e) => e.city_slug === citySlug);
  return {
    days,
    openingKey: (days.find((d) => d.pins.some((p) => !p.off)) ?? days[0]).key,
    later: next ? { key: next.instance_date as string, href: eventPath(next) } : null,
    centre: home.length
      ? [median(home.map((e) => e.lat as number)), median(home.map((e) => e.lng as number))]
      : null,
  };
}
