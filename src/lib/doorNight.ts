// When a night's door opens for check-in, on the event's own clock (`zone`: the series timezone; none = London).
// Pure; the /t page and the live door screen read it.
import { addDaysToKey, dateKeyInTz } from '@/lib/londonDate';
import { asWallClock, eventZone, wallClockToInstant } from '@/lib/time/wallClock';

/** `start` is materialised_start_utc: the event's local wall-clock digits stored with a Z. Null = the date has no time (midnight, as the server reads it). */
/** `until` = the last day of an untimed festival's night (untimedFestivalDoorNight). */
export interface DoorNight { date: string; start: string | null; until?: string }
export type ListedNight = DoorNight & { id: string; runs: boolean };

const HOUR_MS = 3_600_000;
const OPENS_HOURS_BEFORE = 6;

/** Hours from `now` to the night's start; negative once it has started. */
export function hoursToDoorNight(night: DoorNight, now: Date = new Date(), zone?: string | null): number {
  const instant = (wall: string | null) => (wall ? wallClockToInstant(asWallClock(wall), eventZone(zone)) : null);
  const at = instant(night.start) ?? instant(`${night.date}T00:00:00`);
  return at ? (at.getTime() - now.getTime()) / HOUR_MS : 0;
}

/** Not open yet = the night's date is after today AND it starts more than 6 hours away (so a 00:30 start still opens the evening before). */
export const isDoorNotOpenYet = (night: DoorNight, now: Date = new Date(), zone?: string | null): boolean =>
  night.date > dateKeyInTz(now, eventZone(zone)) && hoursToDoorNight(night, now, zone) > OPENS_HOURS_BEFORE;

/** The event read sends no end times: a night is over 12 hours after its start (a date with no time, when that day ends), unless the server's own list says otherwise. */
export const isDoorNightOver = (n: DoorNight, now: Date, zone?: string | null): boolean =>
  n.start ? hoursToDoorNight(n, now, zone) < -12 : hoursToDoorNight({ date: n.until ?? n.date, start: null }, now, zone) < -24;

/** The event read's dates, earliest first. */
export const listedNights = (dates: { id: string; occurrence_date: string; materialised_start_utc: string | null; lifecycle_status: string }[]): ListedNight[] =>
  dates
    .map((d) => ({ id: d.id, date: d.occurrence_date, start: d.materialised_start_utc, runs: d.lifecycle_status === 'scheduled' }))
    .sort((a, b) => (a.start ?? a.date).localeCompare(b.start ?? b.date));

/**
 * untimedFestivalDoorNight: a festival stores its first day (and sometimes its last) as dates; its length is
 * in the programme days. An untimed night stays open to the festival's last day, or to the day before the
 * next listed date. The last day is counted as the server does: `startDate` (else the first date) + the
 * largest programme day offset. No programme days = no guess, the night is unchanged.
 */
export function untimedFestivalDoorNight(nights: ListedNight[], series: { startDate: string | null; program: unknown }): ListedNight[] {
  const days = Array.isArray(series.program) ? (series.program as { day?: { date_offset_days?: unknown } }[]) : [];
  const offsets = days.map((d) => d.day?.date_offset_days).filter((o): o is number => typeof o === 'number');
  const anchor = series.startDate ?? nights.map((n) => n.date).sort()[0];
  if (!offsets.length || !anchor) return nights;
  const last = addDaysToKey(anchor, Math.max(...offsets));
  return nights.map((n, i) => {
    if (n.start) return n;
    const next = nights.slice(i + 1).find((x) => x.date > n.date);
    const before = next ? addDaysToKey(next.date, -1) : last;
    const until = before < last ? before : last;
    return until > n.date ? { ...n, until } : n; // never earlier than the night itself
  });
}

/**
 * The next night the server would check in on, when its door is not open yet; null = the door works as today.
 * `hasMore` = the read holds only the newest dates, so a night at the edge of the page proves nothing.
 * A festival that started in the last 5 days is running.
 */
export function nightNotOpenYet(nights: ListedNight[], o: { festival: boolean; hasMore: boolean; zone?: string | null }, now: Date = new Date()): ListedNight | null {
  const night = nights.find((n) => n.runs && !isDoorNightOver(n, now, o.zone));
  if (!night || (o.hasMore && nights[0]?.id === night.id)) return null;
  if (o.festival && nights.some((n) => { const h = hoursToDoorNight(n, now, o.zone); return h <= 0 && h > -5 * 24; })) return null;
  return isDoorNotOpenYet(night, now, o.zone) ? night : null;
}

const keyDate = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' });
/** "Tue 29 December" for a YYYY-MM-DD key. */
export const nightWord = (key: string): string => {
  const d = new Date(`${key}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? '' : keyDate.format(d).replace(',', '');
};
