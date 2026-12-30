import { nextDateOnWeekday, isHttpUrl } from '../../shared/createModel';
import { addDaysToKey, isRealDateKey, weekdayOfKey } from '@/lib/londonDate';
import type { VenueOption } from '../../shared/publicVenues';
import { pricesProblem, type PriceRow, type Currency } from '../../events/seriesExtras';
import { timesProblem, titleProblem } from '../../shared/programmeModel';
import { emptyForm, type SessForm } from '../data/sessions';
import { DATES_MAX, NAME_MAX, blankCreate, firstDateFits, kindInfo, venueMatches, venueOf, withFirstDate, type CreateDraft, type CreateKind } from './model';
import { fullDate } from '../../shared/dateWords';
import { COUNT_MAX, blankCourse, classesWord, isPrice, type CourseMake, type Step } from './course/courseMake';
import type { FlyerRead, FlyerSession } from './flyerReadShape';

/**
 * flyerToDraft: what the flyer reader returned -> a P3 New event draft, the doubtful fields and a
 * tick list of sessions. Pure: no network, never saves. Description, cover, category and teachers
 * are not touched. Flyer text is untrusted: URLs are stripped (except the ticket link), whitespace
 * collapsed, lengths capped.
 */

export type DraftFieldKey = 'name' | 'venue' | 'firstDate' | 'extraDates' | 'sessions' | 'prices' | 'ticketUrl';
const FIELD_KEYS: readonly DraftFieldKey[] = ['name', 'venue', 'firstDate', 'extraDates', 'sessions', 'prices', 'ticketUrl'];

export interface SessionChoice { id: string; label: string; type: string | null; start: string; end: string; ticked: boolean }
export interface NoteLine { code: string; text: string }
export interface FlyerDraftResult {
  /** Only for a flyer read as a course. */
  course?: FlyerCourse;
  draft: CreateDraft;
  doubtful: DraftFieldKey[];
  venueSaid: string | null;
  sessionChoices: SessionChoice[];
  notes: NoteLine[];
}

const URL_RE = /(?:https?:\/\/|www\.)\S+/gi;
/**
 * N2: a bare domain with a known TLD (bachata.co.uk/tix, salsa.london, BACHATA.CO.UK), plus any
 * path after it. Case-sensitive on purpose: OCR'd text like "Night.Live" or "Studio.Dance" (no
 * space after a full stop) is a sentence, not a link, and is kept.
 */
const TLDS = 'com|net|org|uk|london|io|co|es|eu|ie|de|fr|it|nl|pt|info|biz|events|event|dance|club|app|me|ly|link|site|online|shop|store|tickets|party|live|tv|page|so';
const DOMAIN_RE = new RegExp(`\\b(?:[a-z0-9][a-z0-9-]*(?:\\.[a-z0-9-]+)*\\.(?:${TLDS})|[A-Z0-9][A-Z0-9-]*(?:\\.[A-Z0-9-]+)*\\.(?:${TLDS.toUpperCase()}))\\b(?:\\/\\S*)?`, 'g');
const LABEL_MAX = 60;
const SAID_MAX = 200;

/** Untrusted flyer text: URLs out, whitespace collapsed, capped. */
function cleanText(s: string | null | undefined, max: number): string {
  const raw = (s ?? '').replace(/\s+/g, ' ');
  let out = raw.replace(URL_RE, ' ').replace(DOMAIN_RE, ' ').replace(/\s+/g, ' ');
  // where a link was cut out, tidy the punctuation it leaves behind ("Hall, " -> "Hall")
  if (out !== raw) out = out.replace(/\s+([,;:])/g, '$1').replace(/^[\s,;:]+|[\s,;:]+$/g, '');
  return out.trim().slice(0, max).trim();
}

function ticketUrlOf(raw: string | null): string {
  let u = (raw ?? '').trim();
  if (/^www\./i.test(u)) u = `https://${u}`;
  u = u.replace(/^http:/i, 'https:'); // the form takes https only: an http link would block Save draft
  return u && isHttpUrl(u) ? u.slice(0, 500) : '';
}

const SESSION_TYPE: Record<string, string | null> = { class: 'class', workshop: 'class', party: 'party', social: 'party', doors: null, other: null };

type RealDate = FlyerRead['dates'][number] & { date_start: string };
const hasRealDate = (d: FlyerRead['dates'][number]): d is RealDate => !!d.date_start && isRealDateKey(d.date_start);

/** "Several events" that is one weekly night: no real date anywhere, and every entry names the same weekday ("first Saturday of the month" is not weekly). */
function oneWeeklyNight(read: FlyerRead): boolean {
  const wd = read.dates[0]?.weekday_printed ?? null;
  return read.kind === 'multi_event' && wd !== null && read.dates.every((d) => d.weekday_printed === wd && nthFromText(d.recurrence_text) === null && !/month/i.test(d.recurrence_text ?? '') && !hasRealDate(d));
}

/** Every printed day from `today` on, soonest first; one more than DATES_MAX when there are too many. */
function upcomingDays(dated: readonly RealDate[], today: string, ranges: boolean, overnight: boolean): string[] {
  const days = new Set<string>();
  for (const { date_start: start, date_end: end } of dated) {
    // a late night printed as two days ("21:00 to 04:00") is one night, not two
    const nextMorning = overnight && end === addDaysToKey(start, 1);
    const last = ranges && !nextMorning && end && isRealDateKey(end) && end > start ? end : start;
    for (let d = start > today ? start : today, n = 0; d <= last && n <= DATES_MAX; d = addDaysToKey(d, 1), n += 1) days.add(d);
  }
  return [...days].sort().slice(0, DATES_MAX + 1);
}

function kindOf(read: FlyerRead): CreateKind {
  if (oneWeeklyNight(read)) return 'weekly';
  switch (read.kind) {
    case 'weekly': return 'weekly';
    case 'monthly': return 'monthly';
    case 'course': return 'course';
    case 'festival': return 'festival';
    case 'one_off': {
      const types = read.sessions.map((s) => s.type);
      return types.includes('class') && types.includes('party') ? 'class_party' : 'one_date';
    }
    default: return 'one_date';
  }
}

const DOUBT_NAMES: Record<string, DraftFieldKey> = {
  name: 'name', title: 'name', venue: 'venue', venue_name: 'venue', venue_address: 'venue', firstDate: 'firstDate', first_date: 'firstDate',
  date: 'firstDate', dates: 'firstDate', date_start: 'firstDate', extraDates: 'extraDates', extra_dates: 'extraDates', date_end: 'extraDates',
  sessions: 'sessions', prices: 'prices', price: 'prices', ticketUrl: 'ticketUrl', ticket_url: 'ticketUrl', ticket_url_visible: 'ticketUrl',
};

const WEEKDAY_WORD = '(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*';
const ORDINALS: Record<string, number> = { '1st': 1, first: 1, '2nd': 2, second: 2, '3rd': 3, third: 3, '4th': 4, fourth: 4 };
/**
 * "1st Saturday", "first Friday of the month", "last Sunday": 1..4, -1 (last), or null when the
 * flyer does not say exactly one week ("1st and 3rd Friday" = null: never guess). "last" counts
 * only before a weekday ("last entry 1am" is not a week).
 */
export function nthFromText(text: string | null | undefined): number | null {
  const t = (text ?? '').toLowerCase();
  const found = new Set<number>();
  for (const m of t.matchAll(/\b(1st|first|2nd|second|3rd|third|4th|fourth)\b/g)) found.add(ORDINALS[m[1]]);
  if (new RegExp(`\\blast\\s+${WEEKDAY_WORD}\\b`).test(t)) found.add(-1);
  return found.size === 1 ? [...found][0] : null;
}

const pad = (n: number) => String(n).padStart(2, '0');
/** The nth (1..4) or last (-1) `weekday` of month `m` (1..12) of year `y`, as YYYY-MM-DD. */
function nthWeekdayOfMonth(y: number, m: number, weekday: number, nth: number): string {
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const d1 = 1 + ((weekday - new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 7) % 7);
  const d = nth === -1 ? d1 + 7 * Math.floor((days - d1) / 7) : d1 + 7 * (nth - 1);
  return `${y}-${pad(m)}-${pad(d)}`;
}
/** The first nth-weekday date on or after `today`: this month's, else next month's. */
function nextNthWeekday(today: string, weekday: number, nth: number): string {
  const [y, m] = today.split('-').map(Number);
  const here = nthWeekdayOfMonth(y, m, weekday, nth);
  return here >= today ? here : m === 12 ? nthWeekdayOfMonth(y + 1, 1, weekday, nth) : nthWeekdayOfMonth(y, m + 1, weekday, nth);
}

const CURRENCY_WORDS: Record<string, Currency> = { GBP: 'GBP', '\u00a3': 'GBP', POUND: 'GBP', POUNDS: 'GBP', EUR: 'EUR', '\u20ac': 'EUR', EURO: 'EUR', EUROS: 'EUR', USD: 'USD', $: 'USD' };
/** GBP / EUR / USD (code, symbol or word, any case), else null. */
const currencyOf = (raw: string | null | undefined): Currency | null => CURRENCY_WORDS[(raw ?? '').trim().toUpperCase()] ?? null;

/** What a flyer read as a course fills in on the course screens, with the lines above each of them. A fact that is not clear stays empty. */
export interface FlyerCourse { course: CourseMake; notes: Partial<Record<Step, string[]>>; checkTimes: boolean }

function courseOf(read: FlyerRead, r: Pick<FlyerDraftResult, 'draft' | 'venueSaid' | 'notes'>, printed: readonly string[], today: string): FlyerCourse {
  const { draft: d, venueSaid } = r;
  const blank = blankCourse();
  const dates = printed.slice(0, COUNT_MAX);
  const recurrence = read.dates.map((x) => x.recurrence_text ?? '').join(' ').toLowerCase();
  // one printed date: the pattern is taken only when the flyer says it
  const said = /fortnight|(every|each) (2|two|other|second) ?weeks?|every other/.test(recurrence) ? 'fortnight' : /week|every (mon|tue|wed|thu|fri|sat|sun)/.test(recurrence) ? 'week' : null;
  const pattern = dates.length > 1 ? 'picked' : dates.length ? said : null;
  const start = read.start_time ?? '';
  const end = read.end_time ?? '';
  const price = d.prices[0]?.currency === 'GBP' && isPrice(d.prices[0].price) ? d.prices[0].price : '';
  const course: CourseMake = {
    ...blank, name: d.name, venue: d.venue, pattern, first: dates[0] ?? '', picked: pattern === 'picked' ? dates : [], start, end, price,
    link: d.ticketUrl, pay: d.ticketUrl ? ['ticket_link'] : [],
  };
  const checkTimes = !!(start || end) && read.doubtful_fields.some((f) => f === 'start_time' || f === 'end_time');
  const passed = r.notes.find((n) => n.code === 'past_date');
  const only = (list: (string | false | null | undefined)[]) => list.filter((x): x is string => !!x);
  const notes = {
    name: only([d.name && `Name: ${d.name}`, 'Photo: your flyer', d.venue ? `Venue: ${d.venue.name}` : venueSaid && `Flyer says: ${venueSaid}. It is not on our list, so pick or add the venue.`]),
    dates: only([
      dates.length > 0 && (dates.length > 1 ? `${classesWord(dates.length)}, first ${fullDate(dates[0], today)}` : `First class: ${fullDate(dates[0], today)}`),
      printed.length > COUNT_MAX && `The flyer has more than ${COUNT_MAX} dates. The first ${COUNT_MAX} are listed.`,
      passed && 'The date on the flyer has passed. Add the first date.', checkTimes && 'Check the times: they were hard to read.',
    ]),
    price: only([price && `Whole course: \u00a3${price}`, d.ticketUrl && `Ticket link: ${d.ticketUrl}`]),
  };
  return { course, notes, checkTimes };
}

export function flyerToDraft(read: FlyerRead, venues: readonly VenueOption[], today: string): FlyerDraftResult {
  const asked = kindOf(read);
  const repeating = kindInfo(asked)?.when === 'repeat';
  const dated = read.dates.filter(hasRealDate);
  const upcoming = upcomingDays(dated, today, !repeating, asked !== 'festival' && read.ends_after_midnight);
  // a list of dates that is not a pattern: "Other dates" is the kind that keeps every one
  const kind = !repeating && asked !== 'festival' && upcoming.length > 1 ? 'other_dates' : asked;
  let draft = blankCreate(kind);
  const doubtful = new Set<DraftFieldKey>();
  const notes: NoteLine[] = [];
  const note = (code: string, text: string) => notes.push({ code, text });

  for (const f of read.doubtful_fields) {
    const k = DOUBT_NAMES[f];
    if (k && FIELD_KEYS.includes(k)) doubtful.add(k);
  }

  draft.name = cleanText(read.title, NAME_MAX);

  if (read.event_count_on_flyer > 1 && !oneWeeklyNight(read)) note('many_events', `This flyer has ${read.event_count_on_flyer} events, the others are not read.`);

  const weekday = read.dates.find((d) => d.weekday_printed !== null)?.weekday_printed ?? null;
  const notEnough = read.kind === 'not_enough' || (!dated.length && weekday === null && !(read.venue_name || read.venue_address));
  const repeatNote = () => note('repeats', `This repeats every ${kind === 'monthly' ? 'month' : 'week'}, set how it repeats below.`);

  const recNth = nthFromText(read.dates.map((d) => d.recurrence_text).find(Boolean) ?? null);
  if (upcoming.length) {
    // N1: a printed date from today on always wins (also on a repeating flyer), with its own weekday and week of the month
    const printed = upcoming[0];
    draft = withFirstDate(draft, printed);
    if (repeating) repeatNote();
    // a date that is not its printed weekday, or earlier days left out because they have passed: check it
    if (dated.some((d) => d.date_start < today || (d.weekday_printed !== null && weekdayOfKey(d.date_start) !== d.weekday_printed))) doubtful.add('firstDate');
    if (kind === 'monthly' && draft.repeat.monthBy === 'nth' && recNth !== null) {
      // the rule must carry the flyer's own week of the month; a printed date that is not that week is doubtful
      const rule = { ...draft.repeat, nths: [recNth] };
      if (firstDateFits(rule, printed)) draft = { ...draft, repeat: { ...draft.repeat, nths: [recNth] } };
      else doubtful.add('firstDate');
    }
    // the rule stands in for a repeating flyer's own list: a later printed date it would miss is one to check
    if (repeating && upcoming.some((d) => !firstDateFits(draft.repeat, d))) doubtful.add('firstDate');
    // a range or a list: every further day. DATES_MAX counts the first date too, or Save draft would refuse
    if (!repeating) draft.extraDates = upcoming.slice(1, DATES_MAX);
    if (!repeating && upcoming.length > DATES_MAX) {
      note('too_many_dates', `The flyer spans more than ${DATES_MAX} days. The first ${DATES_MAX} are listed.`);
      doubtful.add('extraDates');
    }
    // several events on one flyer, or a night that ends after midnight: a further day may not be one of its dates
    if ((read.kind === 'multi_event' || (read.ends_after_midnight && kind !== 'festival')) && draft.extraDates.length) doubtful.add('extraDates');
  } else if (repeating && weekday !== null && kind !== 'course') {
    // only a weekday was printed, or every printed date has passed: the date is computed, so it is always marked to check
    repeatNote();
    if (kind === 'monthly') {
      if (recNth !== null) {
        draft = withFirstDate(draft, nextNthWeekday(today, weekday, recNth));
        draft = { ...draft, repeat: { ...draft.repeat, monthBy: 'nth', weekday, nths: [recNth] } };
      }
      // never guess the week of the month: no nth on the flyer = no date
    } else {
      draft = withFirstDate(draft, nextDateOnWeekday(today, weekday));
    }
    doubtful.add('firstDate');
  }
  if (dated.length && !upcoming.length) {
    doubtful.add('firstDate');
    note('past_date', draft.firstDate ? 'The date on the flyer has passed, so this starts on the next one.' : 'The date on the flyer has passed. Add the first date.');
  } else if (!draft.firstDate && !notEnough) note('no_date', 'No date was found on the flyer. Add the first date.');

  // venue: only when exactly one venue matches the flyer's own name
  const said = [cleanText(read.venue_name, SAID_MAX), cleanText(read.venue_address, SAID_MAX)].filter(Boolean);
  let venueSaid: string | null = null;
  const nameTerm = cleanText(read.venue_name, SAID_MAX);
  const hits = nameTerm ? venueMatches(venues, nameTerm, venues.length || 1) : [];
  if (hits.length === 1) {
    draft.venue = venueOf(hits[0]);
  } else if (said.length) {
    venueSaid = said.join(', ');
    doubtful.add('venue');
  } else if (!notEnough) {
    doubtful.add('venue');
    note('no_venue', 'No venue was found on the flyer. Pick one.');
  }

  // sessions: offered as a tick list, never added here
  const sessionChoices: SessionChoice[] = read.sessions.map((s: FlyerSession, i) => {
    const label = cleanText(s.label, LABEL_MAX) || (s.type === 'other' ? 'Session' : s.type[0].toUpperCase() + s.type.slice(1));
    return {
      id: `s${i}`,
      label,
      type: SESSION_TYPE[s.type] ?? null,
      start: s.start ?? '',
      end: s.end ?? '',
      // one the form would refuse (no end time) stays in the list with its start, unticked: ticked, it blocks Save draft
      ticked: !doubtful.has('sessions') && !timesProblem(s.start ?? '', s.end ?? '') && !titleProblem(label),
    };
  });

  // price: a single clear price, one row
  // N5: an unknown currency gives no row (never a silent GBP), and a note says to add the price
  const cur = currencyOf(read.price?.currency);
  const pounds = (read.price?.amount_pence ?? 0) / 100;
  const row: PriceRow = { id: 'flyer-price', name: 'Ticket', price: String(Number.isInteger(pounds) ? pounds : pounds.toFixed(2)), currency: cur ?? 'GBP' };
  const priceOk = !!cur && !pricesProblem([row]);
  if (read.price && !priceOk) note('price_currency', 'The flyer shows a price we could not use. Add it below if you want one.');
  if (read.price && priceOk) {
    draft.prices = [row];
    doubtful.add('prices');
  }

  const url = ticketUrlOf(read.ticket_url_visible);
  if (url) { draft.ticketUrl = url; doubtful.add('ticketUrl'); }

  if (notEnough) {
    const missing = [!draft.firstDate && 'a date', !draft.venue && !venueSaid && 'a venue', !draft.name && 'a name'].filter(Boolean).join(', ');
    note('not_enough', `Not enough was readable on this flyer${missing ? ` (missing ${missing})` : ''}. Fill in the rest below.`);
  }

  const out = { draft, doubtful: FIELD_KEYS.filter((k) => doubtful.has(k)), venueSaid, sessionChoices, notes };
  return asked === 'course' ? { ...out, course: courseOf(read, out, upcoming, today) } : out;
}

/** Adds only the ticked choices to the draft's sessions (replacing the blank starter sessions). */
export function applySessionChoices(draft: CreateDraft, choices: readonly SessionChoice[]): CreateDraft {
  const ticked = choices.filter((c) => c.ticked);
  if (!ticked.length) return draft;
  // SessForm keeps start/end as HH:MM; an end earlier than the start is the next day, exactly as the form expects.
  const sessions: SessForm[] = ticked.map((c) => ({ ...emptyForm((c.type ?? 'party') as never), type: c.type ?? 'party', title: c.label, start: c.start, end: c.end }));
  return { ...draft, sessions };
}
