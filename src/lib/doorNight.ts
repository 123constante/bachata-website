// When a night's door opens for check-in, on the London clock. Pure; the live door screen will read it too.
import { londonTodayKey, londonWallClockToInstant } from '@/lib/londonDate';

/** `start` is materialised_start_utc: London wall-clock digits stored with a Z. Null = the date has no time (midnight, as the server reads it). */
export interface DoorNight { date: string; start: string | null }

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
