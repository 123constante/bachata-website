import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { isNetworkFailure, isOnboardingRefusal } from '@/modules/organiser/shared/selfServeErrors';
import { DATE_CAP } from '@/modules/organiser/p3/model';
import { ownerPassesFromStored } from '@/modules/organiser/shared/seriesCommands';
import { isSessionEndedError } from '@/modules/organiser/p3/data/sessionEnded';
import { P3_PATHS } from '@/modules/organiser/p3/shell/paths';
import { COUNT_MAX, COUNT_MIN, WORDS, classDates, dayWords, type CourseMake, type Now, type Pattern } from '../courseMake';
import { courseFromWorkspace, coursePayload } from '../courseSave';

/**
 * "Teach this course again": new dates and a price for a live or finished course, in one save
 * (organiser_teach_course_again_v1). Who may, what is sent and what a refusal means. Pure.
 */
export const TEACH = {
  button: 'Teach this course again',
  line: 'New dates and price. Same page, same link.',
  failed: 'Could not save. Nothing changed. What you typed is kept.',
  lost: 'The site did not answer, so your new dates may be saved already. Tap Try again. You will never get them twice.',
  cap: `That is more than ${DATE_CAP} dates coming. Pick fewer classes.`,
};

export const againPath = (seriesId: string): string => `${P3_PATHS.event(seriesId)}/again`;

/** The server's own check: an owner or manager of the course's page. Not known yet = no. */
export const mayTeach = (page: { role: string } | null | undefined): boolean => page?.role === 'owner' || page?.role === 'manager';

const running = (ws: EventWorkspace) => ws.dates.filter((d) => d.lifecycle_status !== 'cancelled').sort((a, b) => a.occurrence_date.localeCompare(b.occurrence_date));
const comingCount = (ws: EventWorkspace, today: string): number => ws.dates.filter((d) => d.lifecycle_status === 'scheduled' && d.occurrence_date >= today).length;

/** New classes start after this one. A cancelled date counts too, as on the server. */
export const lastClass = (ws: EventWorkspace): string | null => ws.dates.map((d) => d.occurrence_date).sort().pop() ?? null;

/** The dates of the run on now (else the last one), cancelled ones left out. */
export function runOnNow(ws: EventWorkspace, today: string): { dates: string[]; going: boolean } {
  const all = running(ws);
  const at = all.find((d) => d.occurrence_date >= today) ?? all[all.length - 1];
  return { dates: all.filter((d) => (d.block_no ?? 1) === (at?.block_no ?? 1)).map((d) => d.occurrence_date), going: !!at && at.occurrence_date >= today };
}

/** The first class of a run added after another one, while it has not started. */
function runToCome(ws: EventWorkspace, today: string): string | null {
  const all = running(ws);
  const newest = Math.max(1, ...all.map((d) => d.block_no ?? 1));
  const first = newest > 1 ? all.find((d) => d.block_no === newest)?.occurrence_date : undefined;
  return first && first > today ? first : null;
}

/** A button, a line saying why it is off, or nothing (somebody who helps with the page). */
export interface Foot { button?: boolean; off?: boolean; why?: string }

export function againFoot(ws: EventWorkspace, today: string, may: boolean): Foot {
  if (!may) return {};
  const set = runToCome(ws, today);
  if (set) return { why: `New dates start ${dayWords(set)}. They are set up.` };
  const { lifecycle_status: at } = ws.series;
  if (at === 'paused') return { button: true, off: true, why: 'Restart the course first.' };
  if (at !== 'live' && at !== 'ended') return { button: true, off: true, why: 'Put the course live first.' };
  if (comingCount(ws, today) >= DATE_CAP) return { button: true, off: true, why: `This course already has ${DATE_CAP} dates coming. Add new dates when some have passed.` };
  return { button: true };
}

/** The classes on the list would pass the server's cap on coming dates. */
export const overCap = (ws: EventWorkspace, c: CourseMake, today: string): boolean => comingCount(ws, today) + classDates(c).length > DATE_CAP;

/** The course as its page shows it now, with the dates of the run on now. */
export const courseOnNow = (ws: EventWorkspace, today: string): CourseMake => {
  const { dates } = runOnNow(ws, today);
  return courseFromWorkspace({ ...ws, dates: ws.dates.filter((d) => d.lifecycle_status !== 'cancelled' && dates.includes(d.occurrence_date)) }, ws.program);
};

/** What the flow opens with: everything carried over, the dates and the price empty. */
export const freshAgain = (on: CourseMake): CourseMake => ({
  ...on, pattern: null, first: '', skipped: [], picked: [], adding: '', price: '', onePrice: '',
  count: Math.min(COUNT_MAX, Math.max(COUNT_MIN, classDates(on).length)),
});

/** A price list this screen cannot read (extra keys, its own ids): the team set it. */
export const teamPrices = (stored: unknown): boolean => ownerPassesFromStored(stored) === null;

/** A draft price kept from before the list was the team's is not shown, checked or sent. */
export const dropTeamPrice = <T extends CourseMake>(c: T, stored: unknown): T => (teamPrices(stored) ? { ...c, price: '', onePrice: '' } : c);

/**
 * Only the keys this call takes. Both prices empty (or a free course) = no price key, which keeps the old ones.
 * A typed price replaces the whole stored list, so entries without a kind go back as they were (as on Prices).
 * A list the team set up (teamPrices) is never replaced: no price key, and the price step says so.
 */
export function againPayload(c: CourseMake, seriesId: string, now: Now, stored: unknown): Record<string, unknown> {
  const all = coursePayload(c, '', now, { seriesId, cityId: null });
  const { classes, pattern, first_date, dates, skip_dates, default_passes } = all;
  return {
    classes, pattern, first_date, ...(dates ? { dates } : {}), skip_dates,
    ...(Array.isArray(default_passes) && default_passes.length && !teamPrices(stored)
      ? { default_passes: [...default_passes, ...(ownerPassesFromStored(stored) ?? []).filter((p) => !p.kind)] } : {}),
  };
}

export type AgainRefusal =
  /** Open this step and say this. `field` = where the cursor goes. */
  | { kind: 'say'; at: 'dates' | 'price' | 'look'; words: string; field?: string }
  | { kind: 'signedout' }
  | { kind: 'offline' }
  | { kind: 'profile' };

const RIGHTS = 'You cannot change this course any more. Ask its owner to make you a manager.';
/** invalid_transition codes. */
const STATE_WORDS: Record<string, string> = {
  not_a_course: 'This is not a course, so it cannot be taught again.', course_paused: 'Restart the course first.',
  course_is_draft: 'Put the course live first.', course_not_live: 'Put the course live first.',
};
/** invalid_payload codes the dates screen fixes. */
const DATE_WORDS: Record<string, string> = {
  classes_required: WORDS.count, classes_out_of_range: WORDS.count, dates_count_mismatch: WORDS.count,
  bad_pattern: 'Pick how often.', bad_date: WORDS.far, bad_dates: WORDS.far, first_date_required: 'Pick the first date.', first_date_mismatch: WORDS.far,
  bad_skip_dates: 'One of the skipped dates does not fit. Put it back, then skip the right week.', too_many_skips: WORDS.skipMax,
  past_date: 'That date has passed. Pick a later date.', first_class_started: 'That class has already started. Pick a later date.',
  dates_too_far: WORDS.endsFar, dates_not_after_last: 'Pick a later date.',
};

/** What a refused save means. Matched on the start of the message; the server's own text is never shown. */
export function againRefusal(error: unknown, pattern: Pattern | null): AgainRefusal {
  const raw = (error as { message?: unknown } | null | undefined)?.message;
  const message = typeof raw === 'string' ? raw.trim() : '';
  if (isOnboardingRefusal(error)) return { kind: 'profile' };
  if (/^permission denied for function/.test(message) || isSessionEndedError(error)) return { kind: 'signedout' };
  if (isNetworkFailure(error) || message === 'timeout') {
    return typeof navigator !== 'undefined' && navigator.onLine === false ? { kind: 'offline' } : { kind: 'say', at: 'look', words: TEACH.lost };
  }
  const look = (words: string): AgainRefusal => ({ kind: 'say', at: 'look', words });
  const onDates = (words: string, field = pattern === 'picked' ? 'cm-add' : 'cm-first'): AgainRefusal => ({ kind: 'say', at: 'dates', words, field });
  if (/^permission_denied: caller does not own series/.test(message)) return look(RIGHTS);
  if (/^daily_limit:/.test(message)) return look('You have made a lot of changes today. Try again tomorrow. What you typed is kept.');
  if (/^publish_blocked:/.test(message)) return look('This course needs more details before it can go live again. Add them on the course itself. What you typed is kept.');
  const state = /^invalid_transition: (\w+)/.exec(message)?.[1] ?? '';
  if (state === 'date_cap') return onDates(TEACH.cap);
  if (Object.hasOwn(STATE_WORDS, state)) return look(STATE_WORDS[state]);
  const code = /^invalid_payload: (\w+)/.exec(message)?.[1] ?? '';
  if (code === 'bad_prices') return { kind: 'say', at: 'price', words: WORDS.price, field: 'cm-price' };
  if (Object.hasOwn(DATE_WORDS, code)) return onDates(DATE_WORDS[code], code === 'bad_pattern' ? 'cm-pattern' : undefined);
  return look(TEACH.failed);
}
