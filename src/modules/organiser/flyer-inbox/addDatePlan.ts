/** A flyer for a day the calendar does not have: who may take it, and the one request. Pure. */
import { londonTodayKey } from '@/lib/londonDate';
import type { EventWorkspace } from '../events/eventModel';
import { listJoin } from '../p3/v2/whenModel';
import { addDateRequest } from '../shared/addDate';
import { dayWord } from './cancelPlan';
import type { FlyerFacts, MatchDate, MatchSeries } from './match';

/** Kept on this phone from just before the date is asked for until the flyer is closed. */
export interface Adding { series: string; date: string; added?: boolean }

interface Says { facts: FlyerFacts; lastDays: string[]; recurring: boolean; hasPicture: boolean }

/** The one coming day the flyer names that the calendar has not got, not even cancelled. `days`: the flyer's days with the year put right. */
export function missingDay({ facts, lastDays, recurring, hasPicture }: Says, days: readonly string[], series: MatchSeries, today: string, adding?: Adding): string | null {
  if (!hasPicture || recurring || days.length !== 1 || lastDays.some((d) => !facts.dates.includes(d))) return null;
  const [day] = days;
  // The date may be there already because this card put it there: then only the closing is left.
  if (adding?.series === series.series_id && adding.date === day) return day;
  return day < today || series.dates.some((d) => d.date === day) ? null : day;
}

/** Only a live event that runs again and again. One that has its dates picked by hand counts too. */
export const canTakeDate = ({ format, festival_id, lifecycle_status }: Pick<EventWorkspace['series'], 'format' | 'festival_id' | 'lifecycle_status'>): boolean =>
  format === 'recurring' && !festival_id && lifecycle_status === 'live';

const SHOWN = 3;
/** What the calendar does have. */
export function hasWords(dates: readonly MatchDate[], today: string): string {
  if (!dates.length) return 'The calendar has no coming date.';
  const days = dates.map((d) => dayWord(d.date, today));
  return days.length <= SHOWN ? `The calendar only has ${listJoin(days)}.`
    : `The calendar has ${days.slice(0, SHOWN).join(', ')} and ${days.length - SHOWN} more ${days.length === SHOWN + 1 ? 'date' : 'dates'}.`;
}

const hex = (id: string) => id.replace(/-/g, '').toLowerCase();
/**
 * The key of this card, event and day: always the same, on any phone, so asking again is the same request and never a second date.
 * Three ids of 32 hex digits, put together digit by digit.
 */
export function addKey(cardId: string, seriesId: string, date: string): string {
  const parts = [hex(cardId), hex(seriesId), date.replace(/-/g, '').padStart(32, '0')];
  const out = Array.from({ length: 32 }, (_, i) => parts.reduce((n, p) => n ^ (parseInt(p[i], 16) || 0), 0).toString(16)).join('');
  return [out.slice(0, 8), out.slice(8, 12), out.slice(12, 16), out.slice(16, 20), out.slice(20)].join('-');
}

export const addRequest = (cardId: string, series: Pick<EventWorkspace['series'], 'id' | 'version'>, date: string, coverUrl: string) =>
  addDateRequest({ seriesId: series.id, date, version: series.version, key: addKey(cardId, series.id, date), override: { cover_image_url: coverUrl } });

export const dayPassed = (date: string, now = new Date()): boolean => date < londonTodayKey(now);
