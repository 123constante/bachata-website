import { addDaysToKey } from '@/lib/londonDate';
import { PAYMENT_METHODS, parsePayment } from '@/lib/paymentMethods';
import type { EventWorkspace } from '@/modules/organiser/events/eventModel';
import { allItems, parseTree } from '@/modules/organiser/events/programmeSeriesModel';
import { LEVEL_KEYS } from '@/modules/organiser/shared/programmeModel';
import { isNetworkFailure, isOnboardingRefusal } from '@/modules/organiser/shared/selfServeErrors';
import { emptyForm, everyAddAll } from '@/modules/organiser/p3/data/sessions';
import { isSessionEndedError } from '@/modules/organiser/p3/data/sessionEnded';
import { coursePriceSave, coursePriceView, type NewPassIds } from '@/modules/organiser/p3/v2/coursePriceModel';
import { quotaMessage } from '../serverDraft';
import {
  asksLate, blankCourse, classDates, classRows, isFree, isPrice, priceOf, readCoursePrice, timesBad, withAdding, WORDS,
  type CourseMake, type Late, type Now, type Pattern, type Step,
} from './courseMake';

/**
 * The save rules of a course being made: the payload of organiser_save_course_v1, what each of its refusals
 * means to the person, and a draft on the site read back into the screens. Pure: nothing is sent from here.
 */

const PATTERN: Record<Pattern, string> = { week: 'weekly', fortnight: 'fortnightly', month: 'monthly', picked: 'picked' };

/** What a save needs that is not on the screens. */
export interface SaveFacts {
  /** The course's own id, made in the browser: its price ids come from it. */
  seriesId: string;
  /** From resolveCreateCityId (the picked venue's city, else the organiser's). */
  cityId: string | null;
}

/** The same ids on every save and on every phone, with nothing to remember: the course's id with another last digit. */
const passIds = (seriesId: string): NewPassIds => {
  const other = (n: number) => seriesId.slice(0, -1) + (parseInt(seriesId.slice(-1), 16) ^ n).toString(16);
  return { one_class: other(1), course: other(2) };
};

/** The late rule as the course page counts it: "up to the last class" is "any class". */
const lateOf = (c: CourseMake, classes: number): Late => (c.late === 'upto' && c.upTo >= classes ? 'any' : c.late);

/** The price list, through the course price model as a course with nothing stored yet. */
function passesOf(c: CourseMake, seriesId: string): unknown {
  const priced = isPrice(priceOf(c));
  const course = priced ? priceOf(c) : '';
  const oneClass = priced && isPrice(readCoursePrice(c.onePrice)) ? readCoursePrice(c.onePrice).trim() : '';
  if (!course) return [];
  const empty = { series: { name: c.name, passes: null, late_join: null }, dates: [], program: [] } as unknown as EventWorkspace;
  const view = coursePriceView(empty);
  return coursePriceSave(empty, view, { ...view.saved, course, oneClass }, passIds(seriesId))?.command.payload.default_passes ?? [];
}

/**
 * One class with the course's times, level and teachers. Half a pair, or an end before the start, goes as no times.
 * A length everyAddAll refuses (under 5 minutes, over 12 hours) is one the Dates screen accepts and the server
 * stores, so those times are put on the class as typed: never dropped without a word.
 */
function programOf(c: CourseMake): Record<string, unknown> | undefined {
  const build = (start: string, end: string) => everyAddAll(parseTree(null), [{
    ...emptyForm('class'), title: 'Class', start, end, levels: c.level ? [c.level] : [],
    people: c.teachers.map((t) => ({ profileId: t.id, name: t.name, role: 'teaching' })),
  }]).command?.payload;
  if (!c.start || !c.end || timesBad(c)) return build('', '');
  const usual = build(c.start, c.end);
  if (usual) return usual;
  const odd = build('', '') as { days: { sections: { items: Record<string, unknown>[] }[] }[] } | undefined;
  odd?.days[0].sections[0].items.forEach((i) => Object.assign(i, { start_time: c.start, end_time: c.end }));
  return odd;
}

/**
 * The whole course, on every save: the server keeps the stored value of any key left out, so a cleared answer goes
 * as null (or []). Only a picture that is not uploaded yet is left out. Send it once canBeDraft says yes.
 */
export function coursePayload(course: CourseMake, organiserId: string, now: Now, facts: SaveFacts): Record<string, unknown> {
  const c = withAdding(course, now);
  const dates = classDates(c);
  const picked = c.pattern === 'picked';
  const late = lateOf(c, dates.length);
  return {
    organiser_id: organiserId,
    name: c.name.trim(),
    classes: dates.length,
    pattern: c.pattern && PATTERN[c.pattern],
    first_date: dates[0] ?? null,
    ...(picked ? { dates } : {}),
    skip_dates: classRows(c).filter((r) => r.n === null).map((r) => r.date),
    program: programOf(c),
    signup_rule: c.rule || null,
    late_join: !asksLate(c) || isFree(c) ? null : late === 'upto' ? { rule: late, up_to: c.upTo } : { rule: late },
    default_venue_id: c.venue?.id ?? null,
    // The city follows the venue: the server refuses a city on a course with no venue.
    default_city_id: c.venue ? facts.cityId : null,
    default_description: c.description.trim() || null,
    ...(!c.cover || /^https?:/i.test(c.cover) ? { default_cover_image_url: c.cover || null } : {}),
    default_ticket_url: c.link.trim() || null,
    payment_methods: PAYMENT_METHODS.filter((m) => c.pay.includes(m)).join(',') || null,
    default_passes: passesOf(c, facts.seriesId),
  };
}

export type CourseRefusal =
  /** One of the mockup's four blocks. */
  | { kind: 'block'; block: 'limit' | 'daily' | 'rights' | 'started' }
  /** Open this screen at this field; words null = the screen says it itself. */
  | { kind: 'field'; step: Step; field: string; words: string | null }
  | { kind: 'signedout' }
  /** No reply: it may have been saved. The same key sent again is safe. */
  | { kind: 'noanswer' }
  | { kind: 'profile' }
  /** It is live already. */
  | { kind: 'already' }
  | { kind: 'failed'; words: string };

/** invalid_payload codes the Dates screen fixes. */
const DATE_WORDS: Record<string, string> = {
  classes_required: WORDS.count, classes_out_of_range: WORDS.count, dates_count_mismatch: WORDS.count,
  bad_pattern: WORDS.far, bad_date: WORDS.far, bad_dates: WORDS.far, first_date_mismatch: WORDS.far, first_date_required: WORDS.far, bad_skip_dates: WORDS.far,
  too_many_skips: WORDS.skipMax, dates_too_far: WORDS.endsFar,
};
const PUBLISH_WORDS: Record<string, string> = { course_length_out_of_range: WORDS.count, course_dates_mismatch: WORDS.notLive };

/** What a refused save (or going live) means. Matched on the start of the message; never shows the server's own text. */
export function courseRefusal(error: unknown, pattern: Pattern | null = null): CourseRefusal {
  if (isOnboardingRefusal(error)) return { kind: 'profile' };
  if (isSessionEndedError(error)) return { kind: 'signedout' };
  if (isNetworkFailure(error)) return { kind: 'noanswer' };
  const raw = (error as { message?: unknown } | null | undefined)?.message;
  const message = typeof raw === 'string' ? raw.trim() : '';
  const quota = quotaMessage(error).kind;
  if (quota !== 'other') return { kind: 'block', block: quota === 'open' ? 'limit' : 'daily' };
  if (/^permission_denied: (series\.upsert \(create\) needs|caller does not own series)/.test(message)) return { kind: 'block', block: 'rights' };
  if (/^invalid_transition: course_is_live\b/.test(message)) return { kind: 'already' };
  // "Dates I pick" has no first-date box: its box is the one that adds a date.
  const onDates = (words: string): CourseRefusal => ({ kind: 'field', step: 'dates', field: pattern === 'picked' ? 'cm-add' : 'cm-first', words });
  const publish = /^publish_blocked: (\w+)/.exec(message)?.[1] ?? '';
  if (Object.hasOwn(PUBLISH_WORDS, publish)) return onDates(PUBLISH_WORDS[publish]);
  const code = /^invalid_payload: (\w+)/.exec(message)?.[1] ?? '';
  if (code === 'first_class_started' || code === 'past_date') return { kind: 'block', block: 'started' };
  if (Object.hasOwn(DATE_WORDS, code)) return onDates(DATE_WORDS[code]);
  if (code === 'name_required') return { kind: 'field', step: 'name', field: 'cm-name', words: null };
  if (code === 'default_passes') return { kind: 'field', step: 'price', field: 'cm-price', words: WORDS.price };
  if (code === 'bad_late_join') return { kind: 'field', step: 'price', field: 'cm-upto', words: null };
  return { kind: 'failed', words: WORDS.notSaved };
}

type DateAnswers = Pick<CourseMake, 'pattern' | 'first' | 'count' | 'skipped' | 'picked'>;

/** The pattern the stored dates show. The site does not say it, so anything uneven is a list of dates, never a guessed skip. */
function datesFrom(dates: string[]): DateAnswers {
  const every = (days: number) => dates.length > 1 && dates.every((d, i) => i === 0 || d === addDaysToKey(dates[i - 1], days));
  const pattern = every(7) ? 'week' : every(14) ? 'fortnight' : 'picked';
  return { pattern, first: dates[0], count: dates.length, skipped: [], picked: pattern === 'picked' ? dates : [] };
}

/** What the course's run keeps about its pattern (organiser_course_draft_terms_v1). */
export interface CourseTerms { pattern: string | null; skip_dates: string[] }

/** The stored pattern and skipped dates, only when they give exactly the dates the draft has. */
function keptPattern(dates: string[], terms: CourseTerms | null): DateAnswers | null {
  const pattern = (Object.keys(PATTERN) as Pattern[]).find((p) => PATTERN[p] === terms?.pattern);
  if (!terms || !pattern || !dates.length) return null;
  const picked = pattern === 'picked';
  const kept = { pattern, first: dates[0], count: dates.length, skipped: picked ? [] : terms.skip_dates, picked: picked ? dates : [] };
  return classDates({ ...blankCourse(), ...kept }).join() === dates.join() ? kept : null;
}

/**
 * A draft on the site, back on the screens. `programme` is the workspace's programme tree. `phone` is the copy kept
 * on this phone: when it has the same dates, its pattern and skipped dates are used; else the site's `terms`. The workspace has the venue's
 * id only (name '' until the caller looks it up), and the raffle has its own read.
 */
export function courseFromWorkspace(workspace: EventWorkspace, programme: unknown, phone: CourseMake | null = null, terms: CourseTerms | null = null): CourseMake {
  const s = workspace.series;
  const blank = blankCourse();
  const dates = [...new Set(workspace.dates.filter((d) => d.lifecycle_status !== 'cancelled').map((d) => d.occurrence_date))].sort();
  const same = !!phone && dates.length > 0 && classDates(phone).join() === dates.join();
  const when: Partial<DateAnswers> = same
    ? { pattern: phone.pattern, first: phone.first, count: phone.count, skipped: phone.skipped, picked: phone.picked }
    : dates.length ? keptPattern(dates, terms) ?? datesFrom(dates) : { first: s.default_start_date ?? '', count: s.course_total_sessions ?? blank.count };
  const items = allItems(parseTree(programme));
  const item = items.find((i) => i.type === 'class') ?? items[0];
  const { saved } = coursePriceView(workspace);
  return {
    ...blank,
    ...when,
    name: s.name,
    venue: s.default_venue_id ? { id: s.default_venue_id, name: '', place: null, cityName: null } : null,
    cover: s.default_cover_image_url,
    description: s.default_description ?? '',
    start: item?.start ?? '',
    end: item?.end ?? '',
    level: LEVEL_KEYS.find((l) => item?.levels.includes(l)) ?? null,
    teachers: (item?.people ?? []).filter((p) => p.role === 'teaching').map((p) => ({ id: p.profileId, name: p.name })),
    price: saved.course,
    onePrice: saved.oneClass,
    late: saved.late === 'unset' ? blank.late : saved.late,
    upTo: saved.upTo,
    pay: parsePayment(s.payment_methods),
    link: s.default_ticket_url ?? '',
    rule: s.signup_rule === 'drop_in' || s.signup_rule === 'sign_up_first' ? s.signup_rule : '',
  };
}
