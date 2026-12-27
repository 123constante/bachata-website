// When a night's door opens for check-in, on the London clock. Pure; the /t page and the live door screen read it.
import { londonTodayKey, londonWallClockToInstant } from '@/lib/londonDate';

/** `start` is materialised_start_utc: London wall-clock digits stored with a Z. Null = the date has no time (midnight, as the server reads it). */
export interface DoorNight { date: string; start: string | null }
export type ListedNight = DoorNight & { id: string; runs: boolean };

const HOUR_MS = 3_600_000;
const OPENS_HOURS_BEFORE = 6;

/** Hours from `now` to the night's start; negative once it has started. */
export function hoursToDoorNight(night: DoorNight, now: Date = new Date()): number {
  const at = londonWallClockToInstant(night.start) ?? londonWallClockToInstant(`${night.date}T00:00:00`);
  return at ? (at.getTime() - now.getTime()) / HOUR_MS : 0;
}

/** Not open yet = the night's date is after today AND it starts more than 6 hours away (so a 00:30 start still opens the evening before). */
export const isDoorNotOpenYet = (night: DoorNight, now: Date = new Date()): boolean =>
  night.date > londonTodayKey(now) && hoursToDoorNight(night, now) > OPENS_HOURS_BEFORE;

/** The event read sends no end times: a night is over 12 hours after its start (a date with no time, when that day ends), unless the server's own list says otherwise. */
export const isDoorNightOver = (n: DoorNight, now: Date): boolean => hoursToDoorNight(n, now) < (n.start ? -12 : -24);

/** The event read's dates, earliest first. */
export const listedNights = (dates: { id: string; occurrence_date: string; materialised_start_utc: string | null; lifecycle_status: string }[]): ListedNight[] =>
  dates
    .map((d) => ({ id: d.id, date: d.occurrence_date, start: d.materialised_start_utc, runs: d.lifecycle_status === 'scheduled' }))
    .sort((a, b) => (a.start ?? a.date).localeCompare(b.start ?? b.date));

/**
 * The next night the server would check in on, when its door is not open yet; null = the door works as today.
 * `hasMore` = the read holds only the newest dates, so a night at the edge of the page proves nothing.
 * A festival that started in the last 5 days is running.
 */
export function nightNotOpenYet(nights: ListedNight[], o: { festival: boolean; hasMore: boolean }, now: Date = new Date()): ListedNight | null {
  const night = nights.find((n) => n.runs && !isDoorNightOver(n, now));
  if (!night || (o.hasMore && nights[0]?.id === night.id)) return null;
  if (o.festival && nights.some((n) => { const h = hoursToDoorNight(n, now); return h <= 0 && h > -5 * 24; })) return null;
  return isDoorNotOpenYet(night, now) ? night : null;
}

const keyDate = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' });
/** "Tue 29 December" for a YYYY-MM-DD key. */
export const nightWord = (key: string): string => {
  const d = new Date(`${key}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? '' : keyDate.format(d).replace(',', '');
};
