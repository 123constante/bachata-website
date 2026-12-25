import { addDaysToKey, isRealDateKey, londonDaysBetweenKeys, weekdayOfKey } from '@/lib/londonDate';
import { asWallClockOrNull, wallClockDateKey, wallClockHour, type WallClock } from '@/lib/time/wallClock';
import { MONTH_NAMES, WEEKDAY_NAMES } from '../../shared/dateWords';

/** A festival never shows more squares than this (a bad end date must not paint hundreds). */
const MAX_DAYS = 14;

/**
 * Last festival day: the London calendar date of the occurrence end. An end before 12:00 belongs to the night before
 * (02:00 Monday = last day Sunday). Never earlier than the first day. `endsAt` is the stored London wall clock
 * ("2026-02-08T02:00:00+00"), read as text, never through `new Date`. No / unreadable end: the first day.
 */
export function lastFestivalDay(first: string, endsAt: WallClock | string | null | undefined): string {
  const wc = typeof endsAt === 'string' ? asWallClockOrNull(endsAt) : endsAt;
  const key = wallClockDateKey(wc);
  if (!key || !isRealDateKey(key)) return first;
  // No time part (hour null): the end is the date itself, never moved back.
  const hour = wallClockHour(wc);
  const last = hour !== null && hour < 12 ? addDaysToKey(key, -1) : key;
  return last > first ? last : first;
}

/** Every festival day, first to last (YYYY-MM-DD keys). */
export function festivalDays(first: string, endsAt: WallClock | string | null | undefined): string[] {
  const last = lastFestivalDay(first, endsAt);
  const n = Math.min(londonDaysBetweenKeys(first, last), MAX_DAYS - 1);
  return Array.from({ length: n + 1 }, (_, i) => addDaysToKey(first, i));
}

const dm = (key: string) => {
  const [, m, d] = key.split('-').map(Number);
  return { d, month: MONTH_NAMES[m - 1] };
};

/** "Friday 5 to Sunday 7 February"; across months "Friday 30 January to Sunday 1 February"; one day "Friday 5 February". */
export function festivalRangeWords(days: string[]): string {
  const a = days[0];
  const z = days[days.length - 1];
  const w = (k: string) => WEEKDAY_NAMES[weekdayOfKey(k)];
  const x = dm(a);
  if (a === z) return `${w(a)} ${x.d} ${x.month}`;
  const y = dm(z);
  return x.month === y.month ? `${w(a)} ${x.d} to ${w(z)} ${y.d} ${y.month}` : `${w(a)} ${x.d} ${x.month} to ${w(z)} ${y.d} ${y.month}`;
}

/** The page title: "Fri 18 to Sun 20 Dec"; across months "Fri 30 Jan to Sun 1 Feb"; one day "Fri 5 Feb". */
export function festivalShortWords(days: string[]): string {
  const a = days[0];
  const z = days[days.length - 1];
  const w = (k: string) => `${WEEKDAY_NAMES[weekdayOfKey(k)].slice(0, 3)} ${dm(k).d}`;
  const m = (k: string) => dm(k).month.slice(0, 3);
  if (a === z) return `${w(a)} ${m(a)}`;
  return `${w(a)}${m(a) === m(z) ? '' : ` ${m(a)}`} to ${w(z)} ${m(z)}`;
}
