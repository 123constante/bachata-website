import { keyToUtcNoon, londonDateKey, londonDaysFromTodayForKey } from '@/lib/londonDate';

/** London calendar key (YYYY-MM-DD) for a festival's `date || start_time`, or null. */
const festivalDayKey = (raw: string | null | undefined): string | null => {
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : londonDateKey(d);
};

/** Countdown text for the poster-grid card. A started festival is only listed while it runs, so after day one it reads "On now". */
export const festivalCountdownText = (raw: string | null | undefined, now: Date = new Date()): string => {
  const key = festivalDayKey(raw);
  if (!key) return 'Date to be announced';
  const days = londonDaysFromTodayForKey(key, now);
  if (days < 0) return 'On now';
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `${days} days to go`;
};

/** Day number + CAPS month for the date badge; "--" over "TBA" when there is no date. */
export const festivalBadgeParts = (raw: string | null | undefined): { day: string; month: string } => {
  const key = festivalDayKey(raw);
  if (!key) return { day: '--', month: 'TBA' };
  const month = new Date(keyToUtcNoon(key))
    .toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })
    .toUpperCase();
  return { day: String(Number(key.slice(8, 10))), month };
};
