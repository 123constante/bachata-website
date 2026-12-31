/** A flyer that says a date is cancelled or moved: which date, what stops it, and the one command. Pure. */
import type { EventWorkspace } from '../events/eventModel';
import { shortLabel } from '../p3/v2/whenModel';
import { cancelCommand, cancelOneOffCommand, envelope, moveDateCommand, type CommandEnvelope } from '../shared/seriesCommands';
import type { DateDetail } from '../shared/seriesModel';
import { settleDates, type FlyerFacts, type MatchDate, type MatchSeries } from './match';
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
}
export interface SaysCancelled { moved: boolean; facts: FlyerFacts; movedFrom: string | null; movedTo: string | null }

const days = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b));
/** The new day has no year of its own to check, so a guessed year is the one nearest to the old day. */
function settleTo(to: string, from: string, guessed: boolean): string {
  if (!guessed) return to;
  const near = [-1, 0, 1].map((n) => `${Number(to.slice(0, 4)) + n}${to.slice(4)}`).filter((d) => !Number.isNaN(Date.parse(d)));
  return near.reduce((best, d) => (days(d, from) < days(best, from) ? d : best), to);
}

export function planCancel({ moved, facts, movedFrom, movedTo }: SaysCancelled, series: MatchSeries, picked: string | undefined, today: string): CancelJob {
  const none: CancelJob = { moved, date: null, to: null, stop: null, pick: false, many: [] };
  const stop = (why: string): CancelJob => ({ ...none, stop: why });
  const verb = moved ? 'moved' : 'cancelled';
  const settle = (dates: string[]) => [...new Set(settleDates({ ...facts, dates }, series, today))].sort();
  // A date that is on wins over a cancelled one on the same day.
  const find = (day: string) => series.dates.find((d) => d.date === day && !d.cancelled) ?? series.dates.find((d) => d.date === day);
  const printed = moved ? settle(movedFrom ? [movedFrom] : facts.dates.filter((d) => d !== movedTo)) : settle(facts.dates);

  if (!moved && printed.length > 1) {
    return {
      ...stop(`The flyer names ${printed.length} cancelled dates. Cancel them one at a time on the event page.`),
      many: printed.map((day) => {
        const d = find(day);
        return { date: day, note: day < today ? 'Date passed' : !d ? 'Not on the calendar' : d.cancelled ? 'Already cancelled' : 'On the calendar' };
      }),
    };
  }
  const said = printed.length === 1 ? printed[0] : null;
  if (said && said < today) return stop(`${shortLabel(said)} has passed, so it cannot be ${verb}.`);
  const there = said ? find(said) : undefined;
  if (said && !there) return stop(`${shortLabel(said)} is not on the calendar for ${series.name}.`);
  if (there?.cancelled) return stop(`${shortLabel(there.date)} is already cancelled on the calendar.`);

  if (moved && !movedTo) return stop('The flyer does not say the new date. Open the event to move it.');
  const coming = series.dates.filter((d) => !d.cancelled && d.date >= today);
  if (!said && !coming.length) return stop(`${series.name} has no coming date on the calendar.`);
  const date = there ?? coming.find((d) => d.date === picked) ?? null;
  const job: CancelJob = { ...none, date, pick: !said };
  if (!moved || !movedTo) return job;

  const to = settleTo(movedTo, date?.date ?? today, facts.yearGuessed);
  // With the date picked by hand the pick stays on screen, so another one can be chosen.
  const no = (why: string): CancelJob => ({ ...job, date: null, stop: why });
  if (to < today) return no(`The new date on the flyer, ${shortLabel(to)}, has passed.`);
  if (date?.date === to) return no(`The flyer gives ${shortLabel(to)} as the old date and the new one.`);
  // A cancelled date takes the day too: the server refuses it.
  const taken = date && find(to);
  if (taken) return no(`${series.name} already has a date on ${shortLabel(to)}${taken.cancelled ? ' (a cancelled one)' : ''}, so it cannot be moved there.`);
  return { ...job, to };
}

type EventRow = Pick<EventWorkspace['series'], 'id' | 'version' | 'format' | 'festival_id'>;

/** Festival days hang off the date, so the server never moves one. */
export const festivalStop = (job: CancelJob, series: EventRow): string | null =>
  (job.moved && (series.format === 'festival' || series.festival_id) ? 'Festival dates cannot be moved from here.' : null);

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
