import { LEVEL_KEYS } from '@/modules/organiser/shared/programmeModel';
import { parseTree } from '@/modules/organiser/events/programmeSeriesModel';
import { emptyForm, everyAddAll } from '@/modules/organiser/p3/data/sessions';
import { readCoursePrice } from '@/modules/organiser/p3/new/course/courseMake';
import { courseRefusal } from '@/modules/organiser/p3/new/course/courseSave';
import type { Town } from '../shared/towns';
import { LEVELS, type Answers, type Venue } from './answers';
import { classes } from './screens';
import { fullLink } from './reads';

/**
 * Publishing a course: the answers as course_everyone_save_v1 takes them, and what each of its refusals says to the
 * person. Pure: nothing is sent from here (publishApi.ts sends, usePublish.ts keeps the order).
 */

/** A typed venue found on the map. `of` = the words it was looked up from. */
export interface Place { of: string; lat: number; lng: number; address: string; postcode: string; city: string; country: string }
/** How far publishing has come. Kept with the draft, so a retry or a reload does only what is left. */
export interface Pub {
  /** The account that holds the draft; '' = none yet. */
  owner: string;
  /** Publish was tapped: the email step goes on with it. */
  want: boolean;
  /** Sent, and no answer yet: a reload asks again with the same key. */
  sending: boolean;
  /** The answers last sent, as text: what is live if that answer was lost. */
  sent: string;
  /** Addresses of the uploaded course photo and page photo. */
  cover: string; pic: string;
  place: Place | null;
  /** The typed venue somebody said is a new one, although others are close. */
  sure: string;
  town: { of: string; id: string } | null;
  /** The page name that was refused, and the page that has it. */
  taken: string; twin: { id: string; name: string } | null;
}
export const NO_PUB: Pub = { owner: '', want: false, sending: false, sent: '', cover: '', pic: '', place: null, sure: '', town: null, taken: '', twin: null };

/** What is still to do on a course that is live already. None of it can take the course down. */
export type Todo = 'pic' | 'times' | 'raffle';
export interface Live { owner: string; seriesId: string; eventId: string; organiserId: string; a: Answers; pic: string; cover: string; todo: Todo[];
  /** Level and teachers as saved, while one of their screens is open: Back puts them back. */
  was?: Pick<Answers, 'level' | 'teachers'> }

export interface PageRow { id: string; name: string; slug: string; live: boolean }

export const venueKey = (a: Answers): string => `${a.vname.trim()}|${a.vpost.trim()}`.toLowerCase();
const townKey = (a: Answers): string => a.town.trim().toLowerCase();
export const placeOf = (a: Answers, pub: Pub): Place | null => (pub.place?.of === venueKey(a) ? pub.place : null);
export const townOf = (a: Answers, pub: Pub): string => (pub.town?.of === townKey(a) ? pub.town.id : '');
export const pageReady = (a: Answers): boolean => a.pname.trim().length >= 2 && a.town.trim().length >= 2 && a.pic;

/** The town somebody typed. A UK one first; "Newcastle" is "Newcastle upon Tyne" too. null = none by that name. */
export function pickTown(found: readonly Town[], typed: string): { of: string; id: string } | null {
  const t = typed.trim().toLowerCase().split(',')[0].trim();
  const uk = (x: Town) => x.code === 'GB';
  const same = found.filter((x) => x.name.toLowerCase() === t);
  const alike = found.filter((x) => x.name.toLowerCase().startsWith(`${t} `) || x.name.toLowerCase().startsWith(`${t}-`));
  const hit = same.find(uk) ?? alike.find(uk) ?? same[0] ?? alike[0];
  return hit ? { of: typed.trim().toLowerCase(), id: hit.id } : null;
}

// ---- the course ----------------------------------------------------------------------------
const PAY_CODE: Record<string, string> = { 'Booking link': 'ticket_link', 'Pay at the door': 'door', 'Bank transfer': 'bank_transfer', Cash: 'cash' };
const DAY = 864e5;
const ms = (date: string) => Date.parse(`${date}T12:00:00Z`);
const iso = (at: number) => new Date(at).toISOString().slice(0, 10);
const dow = (date: string) => String(new Date(ms(date)).getUTCDay());
type Time = { s: string; e: string };

const inOrder = (a: Answers) => [...classes(a)].sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0));

/** The usual time of each weekday ("0" = Sunday), from the classes as they are now: the time most of them have. */
function dayTimes(a: Answers): Record<string, Time> {
  const out: Record<string, Time> = {};
  const seen: Record<string, Record<string, number>> = {};
  for (const c of inOrder(a)) {
    const d = dow(c.at);
    const n = ((seen[d] ??= {})[`${c.s}-${c.e}`] = (seen[d][`${c.s}-${c.e}`] ?? 0) + 1);
    const best = out[d] ? seen[d][`${out[d].s}-${out[d].e}`] : 0;
    if (n > best) out[d] = { s: c.s, e: c.e };
  }
  return out;
}
/** Classes whose time is not their weekday's: set one by one once the course is live, the save has no place for them. */
export function oddTimes(a: Answers): { date: string; s: string; e: string }[] {
  const usual = dayTimes(a);
  return inOrder(a).filter((c) => c.s !== usual[dow(c.at)].s || c.e !== usual[dow(c.at)].e).map((c) => ({ date: c.at, s: c.s, e: c.e }));
}

/** Weekly or every 2 weeks, with the weeks missed; anything else goes as a list of dates. */
function datesOf(a: Answers): Record<string, unknown> {
  const dates = inOrder(a).map((c) => c.at);
  const [first, last] = [ms(dates[0]), ms(dates[dates.length - 1])];
  const gap = a.often === 'Every week' ? 7 : a.often === 'Every 2 weeks' ? 14 : 0;
  const skips: string[] = [];
  if (gap) for (let at = first; at < last; at += gap * DAY) if (!dates.includes(iso(at))) skips.push(iso(at));
  const steady = gap > 0 && skips.length <= 20 && dates.every((d) => Math.round((ms(d) - first) / DAY) % gap === 0);
  return { classes: dates.length, first_date: dates[0], ...(steady ? { pattern: gap === 7 ? 'weekly' : 'fortnightly', skip_dates: skips } : { pattern: 'picked', dates, skip_dates: [] }) };
}

/** One class with the course's usual time. A length the organiser app refuses (over 12 hours) goes as typed. */
function programOf(a: Answers): unknown {
  const build = (start: string, end: string) => everyAddAll(parseTree(null), [{ ...emptyForm('class'), title: 'Class', start, end, levels: [], people: [] }]).command?.payload;
  const usual = build(a.t1s, a.t1e);
  if (usual) return usual;
  const odd = build('', '') as { days: { sections: { items: Record<string, unknown>[] }[] }[] } | undefined;
  odd?.days[0].sections[0].items.forEach((i) => Object.assign(i, { start_time: a.t1s, end_time: a.t1e }));
  return odd;
}

/** The same ids on every save: the draft's key with another last digit. */
const passId = (key: string, n: number) => key.slice(0, -1) + (parseInt(key.slice(-1), 16) ^ n).toString(16);
const pass = (id: string, name: string, kind: string, amount: string) => ({ id, name, currency: 'GBP', kind, price: Number(readCoursePrice(amount)) });

/** The `course` part: whole on every save. `cover` '' = not uploaded yet, so it is left out. */
export function coursePart(a: Answers, key: string, cover: string): Record<string, unknown> {
  const usual = dayTimes(a);
  const own = Object.values(usual).some((t) => t.s !== a.t1s || t.e !== a.t1e);
  const book = a.book.startsWith('Yes');
  const late = a.free || !book ? null : a.join.startsWith('Yes, any') ? { rule: 'any' } : a.join.startsWith('Yes') ? { rule: 'upto', up_to: a.upto } : { rule: 'no' };
  const link = !a.free && a.pay.includes('Booking link') && a.link.trim();
  return {
    name: a.name.trim(), ...datesOf(a), program: programOf(a),
    day_times: own ? Object.fromEntries(Object.entries(usual).map(([d, t]) => [d, { start_time: t.s, end_time: t.e }])) : null,
    signup_rule: book ? 'sign_up_first' : a.book ? 'drop_in' : null, late_join: late,
    default_description: a.desc.trim() || null, default_ticket_url: link ? fullLink(link) : null,
    payment_methods: a.free ? 'free' : a.pay.map((x) => PAY_CODE[x]).filter(Boolean).join(',') || null,
    default_passes: a.free ? [] : [...(a.one && a.amt1 ? [pass(passId(key, 1), 'One class', 'one_class', a.amt1)] : []), pass(passId(key, 2), 'Whole course', 'course', a.amt)],
    ...(cover ? { default_cover_image_url: cover } : {}),
  };
}

/** The whole `p_draft`. A page is sent by its id, or as a name for a new one, or not at all while neither is known. */
export function draftPart(a: Answers, key: string, pub: Pub, pageId: string): Record<string, unknown> {
  const place = placeOf(a, pub);
  const town = townOf(a, pub);
  const name = a.pname.trim();
  return {
    page: pageId ? { id: pageId } : name ? { name, ...(town ? { city: town } : {}) } : null,
    venue: a.venueId ? { id: a.venueId } : {
      name: a.venue.trim(),
      ...(place ? { lat: place.lat, lng: place.lng, ...(place.address ? { address: place.address } : {}), ...(place.postcode ? { postcode: place.postcode } : {}), ...(place.city ? { city_name: place.city } : {}), ...(place.country ? { country: place.country } : {}) } : {}),
      ...(pub.sure && pub.sure === venueKey(a) ? { confirm_new: true } : {}),
    },
    course: coursePart(a, key, pub.cover),
  };
}

export const LEVEL_KEY = Object.fromEntries(LEVELS.map((x, i) => [x, LEVEL_KEYS[i]])) as Record<string, string>;

// ---- what a refusal means --------------------------------------------------------------------
/** An answer of the server, or 'no_reply'. */
export interface Answer { ok: boolean; reason: string; body: Record<string, unknown> }
/** Where to go ('' = stay), what to say, and whether this account is of no use here. */
export interface Refusal { to: string; words: string; near?: Venue; barred?: boolean }

const KEPT = 'Your course is kept.';
const PAGE_BLOCKED = `This page is blocked, so nothing can be published on it. ${KEPT}`;
const VENUE_LOST = 'We could not find that place on the map. Check the postcode, or paste a map link.';
export const SAY = {
  noReply: `The site did not answer. ${KEPT} Tap Publish again: you never get two.`,
  noReplyNext: `The site did not answer. ${KEPT} Tap Next again.`,
  town: 'We could not find that town. Check the spelling, or type the nearest big town.',
  venueLost: VENUE_LOST,
  photo: `The photo did not upload. Check your connection and try again. ${KEPT}`,
  photoBig: 'That photo is too big. Pick one under 10 MB.',
  photoGone: 'This phone no longer has your photo. Add it again.',
  twice: 'Two classes are on the same day. Change one of them.',
  sameTime: 'The start and end time are the same. Change one of them.',
  earlier: 'This course was already live, with the answers you sent before. Change the rest in Edit.',
  ask: 'We could not send that. Check your connection and try again.',
} as const;
const LIMIT: Record<string, string> = {
  drafts: `You have started 20 courses today. Try again tomorrow. ${KEPT}`,
  pages: `You can make 3 pages a day. Try again tomorrow. ${KEPT}`,
  venues: `You can add 10 venues a day. Pick one from the list, or try again tomorrow. ${KEPT}`,
  courses: `You have too many courses waiting, or made too many today. Finish one, or try again tomorrow. ${KEPT}`,
};
const MISSING: Record<string, string> = { cover: 'photo', photo: 'photo', venue: 'venue', city: 'venue', name: 'name', title: 'name', date: 'many', dates: 'many', time: 'first', start_time: 'first' };
/** The course save's own refusals, by the screen that mends them. */
const DETAIL_SCREEN: Record<string, string> = { dates: 'many', name: 'name', price: 'price' };
const DETAIL_WORDS: Record<string, string> = { dates: 'Those dates cannot be used. Check how many classes there are and the first date.', name: 'Type a name, at least 3 letters.', price: 'That amount cannot be used. Check it.' };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

export function refusalOf({ reason, body }: Answer): Refusal {
  const stay = (words: string): Refusal => ({ to: '', words });
  switch (reason) {
    case 'signed_out': return { to: 'email', words: '' };
    case 'signin_doorway_read_only': return { to: 'email', words: '', barred: true };
    case 'email_not_verified': return { to: 'email', words: `Your email is not confirmed yet. Ask for a code. ${KEPT}`, barred: true };
    case 'choose_page': return { to: 'pick', words: '' };
    case 'page_not_found': return { to: 'pick', words: `That page is no longer there. Pick another. ${KEPT}` };
    case 'page_not_live': return stay(PAGE_BLOCKED);
    case 'page_run_by_someone_else': return { to: isObj(body.page) ? 'match' : 'page', words: '' };
    case 'name_taken': case 'page_name_missing': return { to: 'page', words: '' };
    case 'page_name_invalid': return { to: 'page', words: 'That name cannot be used. Try your name or your school name.' };
    case 'page_link_invalid': return { to: 'page', words: `That page could not be made. Try again. ${KEPT}` };
    case 'page_needs_review': return stay(`We check new pages in this town first, so your course is not live yet. Message us. ${KEPT}`);
    case 'signup_not_open': return stay(`New pages are closed right now. Try again later. ${KEPT}`);
    case 'city_not_found': return { to: 'page', words: SAY.town };
    case 'venue_missing': return { to: 'venue', words: 'Choose a venue.' };
    case 'venue_not_found': return { to: 'venue', words: 'That venue is no longer on the list. Pick another, or add it.' };
    case 'venue_invalid': return { to: 'addvenue', words: VENUE_LOST };
    case 'town_needed': return { to: 'addvenue', words: 'We could not tell which town this venue is in. Paste its map link, or pick a venue from the list.' };
    case 'venue_nearby': {
      const v = (Array.isArray(body.venues) ? body.venues : []).find((x) => isObj(x) && str(x.id) && str(x.name)) as Record<string, unknown> | undefined;
      const line = v ? [v.address, v.city_name, v.postcode].map(str).filter(Boolean).join(', ') : '';
      return v ? { to: '', words: '', near: { id: str(v.id), name: str(v.name), line } } : { to: 'addvenue', words: 'A venue very close to this one is on the list already. Pick it there.' };
    }
    case 'not_ready': {
      const to = (Array.isArray(body.missing) ? body.missing : []).map((x) => MISSING[str(x)]).find(Boolean);
      return { to: to ?? '', words: to ? 'This still needs an answer before your course can go live.' : `Something is still missing, so your course is not live yet. ${KEPT}` };
    }
    case 'limit_reached': return stay(LIMIT[str(body.limit)] ?? `That is today\u2019s limit. Try again tomorrow. ${KEPT}`);
    case 'course_refused': {
      const r = courseRefusal({ message: str(body.detail) });
      if (r.kind === 'block' && r.block === 'started') return { to: 'many', words: 'The first class has already started or passed. Pick a new date.' };
      if (r.kind === 'block' && r.block !== 'rights') return stay(LIMIT.courses);
      if (r.kind === 'field' && DETAIL_SCREEN[r.step]) return { to: DETAIL_SCREEN[r.step], words: DETAIL_WORDS[r.step] };
      return stay(`Your course was not accepted. Check your answers and try again. ${KEPT}`);
    }
    case 'no_reply': return stay(SAY.noReply);
    // draft_key_missing, draft_missing, draft_invalid, onboarding_incomplete, and anything new
    default: return stay(`Your course did not go live. Try again, or message us. ${KEPT}`);
  }
}

/** The level and "I teach it" step after the course is live. */
export const teachWords = (reason: string): string => {
  switch (reason) {
    case 'profile_incomplete': case 'dancer_profile_needed': return 'Finish your own profile first: name, town, dance role and photo. Your course stays live.';
    case 'teacher_not_shown': return 'We cannot show you as a teacher yet. Message us. Your course stays live.';
    case 'not_your_course': return 'You cannot change this course. Ask the page owner.';
    case 'signed_out': return 'You are signed out. Sign in, then try again. Your course stays live.';
    case 'no_reply': return 'That did not save. Check your connection and try again.';
    default: return 'That did not save. Try again. Your course stays live.';
  }
};
