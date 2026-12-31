/** A flyer that says an event is off until a day: which nights that takes, what stops it, and the one command. Pure. */
import { addDaysToKey, londonDaysBetweenKeys, weekdayOfKey } from '@/lib/londonDate';
import type { EventWorkspace } from '../events/eventModel';
import { listJoin, shortLabel } from '../p3/v2/whenModel';
import { MONTH_NAMES } from '../shared/dateWords';
import { envelope, lifecycleCommand, type CommandEnvelope } from '../shared/seriesCommands';
import { dayWord, far, yearOn } from './cancelPlan';
import type { MatchDate, MatchSeries } from './match';

export interface OffJob {
  /** The day the event is back on. */
  backOn: string;
  /** The coming dates that are on and fall before it. */
  nights: MatchDate[];
  /** Why there is no button, as far as the flyer and the calendar list say. */
  stop: string | null;
}

/** The server takes a day after today and at most this many days on. */
const MOST = 365;

export function planOff(pauseUntil: string, yearGuessed: boolean, series: MatchSeries, today: string): OffJob {
  // Only a year that was a guess is put right, and only when it is far behind.
  const backOn = yearGuessed && pauseUntil < today && far(pauseUntil, today) ? yearOn(pauseUntil, 1) : pauseUntil;
  const say = dayWord(backOn, today);
  const stop = backOn < today ? `The flyer says it is back on ${say}, and that day has passed.`
    : backOn === today ? `The flyer says it is back on ${say}. That is today, so there is nothing to pause.`
    : londonDaysBetweenKeys(today, backOn) > MOST ? `${say} is more than a year away, so it cannot be paused from here.`
    : null;
  return { backOn, stop, nights: stop ? [] : series.dates.filter((d) => !d.cancelled && d.date >= today && d.date < backOn) };
}

/** The same for the event as it stands now. */
export function pauseStop({ series, backOn }: Pick<EventWorkspace, 'series' | 'backOn'>, today: string): string | null {
  if (series.lifecycle_status === 'paused') return `${series.name} is already paused${backOn ? ` until ${dayWord(backOn, today)}` : ''}.`;
  if (series.lifecycle_status === 'ended') return `${series.name} has ended, so it cannot be paused.`;
  if (series.lifecycle_status !== 'live') return `${series.name} is not live, so it cannot be paused.`;
  if (series.format === 'festival' || series.festival_id) return `${series.name} is a festival, so it cannot be paused from here.`;
  if (series.format === 'course') return `${series.name} is a course, so it cannot be paused from here.`;
  return series.format === 'recurring' ? null : `${series.name} is on one date only, so it cannot be paused.`;
}

export const pauseEnvelope = (job: OffJob, series: Pick<EventWorkspace['series'], 'id' | 'version'>): CommandEnvelope | null =>
  (job.stop ? null : envelope(series.id, series.version, lifecycleCommand('paused', { backOn: job.backOn })));

/** "Fri 8, 15, 22 and 29 Jan": the days of one month and weekday together. */
export function nightWords(days: readonly string[], today: string): string {
  const groups: string[][] = [];
  for (const day of [...new Set(days)].sort()) {
    const open = groups.at(-1);
    if (open && open[0].slice(0, 7) === day.slice(0, 7) && weekdayOfKey(open[0]) === weekdayOfKey(day)) open.push(day);
    else groups.push([day]);
  }
  return groups.map((g) => {
    if (g.length === 1) return dayWord(g[0], today);
    const [weekday, , ...month] = dayWord(g[g.length - 1], today).split(' ');
    return `${weekday} ${listJoin(g.map((d) => shortLabel(d).split(' ')[1]))} ${month.join(' ')}`;
  }).join(', ');
}

/** "February", with the year when it is far off. */
export const monthWord = (day: string, today: string): string => `${MONTH_NAMES[Number(day.slice(5, 7)) - 1]}${far(day, today) ? ` ${day.slice(0, 4)}` : ''}`;
/** Midnight may have passed since the card was opened. */
export const backOnPassed = (job: OffJob, today: string): boolean => job.backOn < addDaysToKey(today, 1);
