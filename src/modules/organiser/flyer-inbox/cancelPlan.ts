/** A flyer that says a date is cancelled or moved: which date, what stops it, and the one command. Pure. */
import { isRealDateKey, londonDaysBetweenKeys } from '@/lib/londonDate';
import type { EventWorkspace } from '../events/eventModel';
import { canCancelOneOff } from '../p3/model/cancel';
import { shortLabel } from '../p3/v2/whenModel';
import { cancelCommand, cancelOneOffCommand, envelope, moveDateCommand, type CommandEnvelope } from '../shared/seriesCommands';
import type { DateDetail } from '../shared/seriesModel';
import type { FlyerFacts, MatchDate, MatchSeries } from './match';
import type { DatePeople } from './soldRead';

export interface CancelJob {
  moved: boolean;
  /** The one date the button names. null: nothing can be saved, or no date is picked yet. */
  date: MatchDate | null;
  /** The new day of a move. */
  to: string | null;
  /** Why there is no button. */
  stop: string | null;
  /** The flyer names no date, so it is picked by hand. */
  pick: boolean;
  /** Several cancelled dates: listed, never saved from here. */
  many: { date: string; note: string }[];
  /** Other days a flyer about a move names: nothing is done with them, so the card says so. */
  also: string[];
}
export interface SaysCancelled { moved: boolean; facts: FlyerFacts; lastDays: string[]; movedFrom: string | null; movedTo: string | null }

/** Further off than this, a day is said with its year, and a guessed year may be the wrong one. */
const FAR = 180;
export const far = (day: string, today: string) => Math.abs(londonDaysBetweenKeys(today, day)) > FAR;
/** "Tue 12 Jan", with the year when it is far off, so next year's date never looks like this one. */
export const dayWord = (day: string, today: string): string => `${shortLabel(day)}${far(day, today) ? ` ${day.slice(0, 4)}` : ''}`;
export const yearOn = (day: string, by: number): string => {
  const next = `${Number(day.slice(0, 4)) + by}${day.slice(4)}`;
  return isRealDateKey(next) ? next : day;
};

export function planCancel({ moved, facts, lastDays, movedFrom, movedTo }: SaysCancelled, series: MatchSeries, picked: string | undefined, today: string): CancelJob {
  const none: CancelJob = { moved, date: null, to: null, stop: null, pick: false, many: [], also: [] };
  const stop = (why: string): CancelJob => ({ ...none, stop: why });
  const verb = moved ? 'moved' : 'cancelled';
  const say = (day: string) => dayWord(day, today);
  // A move with no other date printed has nothing that says its year was read.
  const guessed = facts.yearGuessed || (moved && !facts.dates.length);
  // Not settleDates: that looks for the same day in any year on the calendar, and a date that passed last week would become next year's.
  const settle = (dates: string[]) => [...new Set(dates.map((d) => {
    if (!guessed || !far(d, today)) return d;
    if (d < today) return yearOn(d, 1);
    const before = yearOn(d, -1);
    return !find(d) && before >= today && find(before) ? before : d;
  }))].sort();
  // A date that is on wins over a cancelled one on the same day.
  const find = (day: string) => series.dates.find((d) => d.date === day && !d.cancelled) ?? series.dates.find((d) => d.date === day);
  const printed = moved ? settle(movedFrom ? [movedFrom] : facts.dates.filter((d) => d !== movedTo)) : settle(facts.dates);

  // "8 to 22 January" is every date in between too. A festival over three days is still one date.
  const last = moved ? undefined : settle(lastDays).at(-1);
  const all = [...new Set([...printed, ...(last ? series.dates.map((d) => d.date).filter((d) => d > printed[0] && d <= last) : [])])].sort();
  if (!moved && all.length > 1) {
    return {
      ...stop(`The flyer names ${all.length} cancelled dates. Cancel them one at a time on the event page.`),
      many: all.map((day) => {
        const d = find(day);
        return { date: day, note: day < today ? 'Date passed' : !d ? 'Not on the calendar' : d.cancelled ? 'Already cancelled' : 'On the calendar' };
      }),
    };
  }
  const said = printed.length === 1 ? printed[0] : null;
  if (said && said < today) return stop(`${say(said)} has passed, so it cannot be ${verb}.`);
  const there = said ? find(said) : undefined;
  if (said && !there) return stop(`${say(said)} is not on the calendar for ${series.name}.`);
  if (there?.cancelled) return stop(`${say(there.date)} is already cancelled on the calendar.`);

  if (moved && !movedTo) return stop('The flyer does not say the new date. Open the event to move it.');
  const coming = series.dates.filter((d) => !d.cancelled && d.date >= today);
  if (!said && !coming.length) return stop(`${series.name} has no coming date on the calendar.`);
  const date = there ?? coming.find((d) => d.date === picked) ?? null;
  const job: CancelJob = { ...none, date, pick: !said };
  if (!moved || !movedTo) return job;

  // The year as read stands, unless it was a guess that puts the new day far before the old one or today.
  const old = date?.date ?? today;
  const to = guessed && ((movedTo < today && far(movedTo, today)) || (movedTo < old && far(movedTo, old))) ? yearOn(movedTo, 1) : movedTo;
  // With the date picked by hand the pick stays on screen, so another one can be chosen.
  const no = (why: string): CancelJob => ({ ...job, date: null, stop: why });
  if (to < today) return no(`The new date on the flyer, ${say(to)}, has passed.`);
  if (date?.date === to) return no(`The flyer gives ${say(to)} as the old date and the new one.`);
  // A cancelled date takes the day too: the server refuses it.
  const taken = date && find(to);
  if (taken) return no(`${series.name} already has a date on ${say(to)}${taken.cancelled ? ' (a cancelled one)' : ''}, so it cannot be moved there.`);
  return { ...job, to, also: said ? settle(facts.dates.filter((d) => d !== movedTo)).filter((d) => d !== said && d !== to) : [] };
}

type EventRow = Pick<EventWorkspace['series'], 'id' | 'version' | 'format' | 'festival_id'>;

/** Festival days hang off the date, so the server never moves one. */
export const festivalStop = (job: CancelJob, series: EventRow): string | null =>
  (job.moved && (series.format === 'festival' || series.festival_id) ? 'Festival dates cannot be moved from here.' : null);

/** The rule of "Cancel the event" on the event page: a one-off that is paused, or has started, cannot be cancelled. */
export function oneOffStop(job: CancelJob, { series, dates }: Pick<EventWorkspace, 'series' | 'dates'>, today: string, now: Date): string | null {
  if (job.moved || series.format !== 'one_off') return null;
  const rule = canCancelOneOff({
    kind: 'oneoff', lifecycle: series.lifecycle_status,
    dates: dates.map((d) => ({ date: d.occurrence_date, cancelled: d.lifecycle_status === 'cancelled', startUtc: d.materialised_start_utc })),
  }, today, now);
  return rule ? rule.reason : `${series.name} is not live, so it cannot be cancelled.`;
}

/** The date read now is still the one the button names. */
export const stillThere = (job: CancelJob, detail: DateDetail): boolean => !detail.cancelled && detail.date === job.date?.date;

export const emailsFor = (job: CancelJob, people: DatePeople): number => (job.moved ? people.moveEmails : people.cancelEmails);

/** One command for one date. A one-off is cancelled on the event, at its version: a move of its date changes that too. */
export function cancelEnvelope(job: CancelJob, series: EventRow, detail: DateDetail): CommandEnvelope | null {
  if (!job.date || job.stop || job.date.occurrence_id !== detail.occurrenceId) return null;
  if (job.moved) return job.to ? envelope(detail.occurrenceId, detail.version, moveDateCommand(job.to, true)) : null;
  return series.format === 'one_off'
    ? envelope(series.id, series.version, cancelOneOffCommand('Other'))
    : envelope(detail.occurrenceId, detail.version, cancelCommand('Other'));
}
