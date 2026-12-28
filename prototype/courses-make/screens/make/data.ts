// MOCKUP ONLY. Made-up course, people and places, and what each case starts from.
import { addDaysToKey, londonTodayKey, weekdayOfKey } from '@/lib/londonDate';
import { blankCourse, classDates, type CourseMake, priceOf, type Status, type Step } from './courseMake';

export const ORG = 'Example Bachata';
export const TODAY = londonTodayKey();
/** A Tuesday two to three weeks away, so the drawing never shows an old date. */
const FIRST = addDaysToKey(TODAY, 14 + ((2 - weekdayOfKey(TODAY) + 7) % 7));

const uid = (n: number) => `00000000-0000-4000-9200-${String(n).padStart(12, '0')}`;
export const TEACHERS = ['Ana Example', 'Leo Example', 'Mia Sample', 'Sam Sample'].map((name, i) => ({ id: uid(i + 1), name }));
export const VENUES = [
  { id: uid(21), name: 'Example Dance Studio', neighbourhood: 'Camden', city_name: 'London', address: '1 Example Street', postcode: 'NW1 0AA' },
  { id: uid(22), name: 'The Sample Hall', neighbourhood: 'Brixton', city_name: 'London', address: '2 Sample Road', postcode: 'SW9 0AA' },
];

const poster = (top: string, line: string, a: string, b: string) => `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="800" height="800" fill="url(#g)"/><circle cx="620" cy="190" r="230" fill="#fff" opacity=".12"/><circle cx="160" cy="650" r="280" fill="#000" opacity=".12"/><text x="60" y="380" font-family="Arial" font-weight="700" font-size="104" fill="#fff">${top}</text><text x="60" y="480" font-family="Arial" font-size="58" fill="#fff">${line}</text></svg>`)}`;
export const COVER = poster('Bachata', 'for beginners', '#b9481a', '#5a1538');

const NAME = { name: 'Bachata for Beginners', venue: { id: VENUES[0].id, name: VENUES[0].name, place: 'Camden', cityName: 'London' }, cover: COVER, description: 'Start from zero. We go step by step, and you practise with everyone in the room.' };
const DATES = { pattern: 'week' as const, first: FIRST, count: 8, start: '19:30', end: '20:30' };
const LEVEL = { level: 'beginner' as const, teachers: TEACHERS.slice(0, 2) };
const PRICE = { price: '80', onePrice: '12', pay: ['bank_transfer' as const, 'cash' as const], link: 'https://example.com/book' };

export const blank = blankCourse();
const named: CourseMake = { ...blank, ...NAME };
const dated: CourseMake = { ...named, ...DATES };
const taught: CourseMake = { ...dated, ...LEVEL };
const full: CourseMake = { ...taught, ...PRICE };
const third = addDaysToKey(FIRST, 14);
const picked = [0, 2, 7, 9].map((n) => addDaysToKey(FIRST, n));

/** A course left unfinished: what was typed, the screen it was left on, and whether the site has it as a draft. */
export interface Left { course: CourseMake; at: Step; server: boolean; /** The draft on the site does not have the newest changes. */ ahead?: boolean }

export type Screen = 'start' | Step | 'done' | 'drafts' | 'public';
export type Look = 'tile' | 'ask' | 'after';
export interface Scene {
  id: string; label: string; screen: Screen; course: CourseMake; status?: Status; look?: Look;
  /** Step 1: what is already tapped. */
  start?: { what?: 'event' | 'course'; how?: 'once' | 'repeats' | 'dates' | 'course'; every?: 'week' | 'fortnight' | 'month' };
  /** The photo was refused. */
  badPicture?: boolean;
  /** Publish or Next was tapped, so what is wrong shows. */
  tried?: boolean;
  /** Step 1 cannot open a course. */
  stop?: 'limit' | 'daily' | 'helper';
  /** The app's own screens before step 1: no organiser page, or its setup is not finished. */
  gate?: 'none' | 'setup';
  /** Step 1 already asked how often (look 3). */
  asked?: boolean;
  /** What the site answers to the next save. */
  reply?: 'error' | 'signedout';
  refused?: 'draft' | 'publish';
  /** The tap that is saving or failed. Next or Publish when not said. */
  act?: 'next' | 'later';
  /** The site has an older draft than this phone. */
  ahead?: boolean;
  /** What the result screen says was saved. */
  result?: 'live' | 'draft' | 'phone';
  /** A course left unfinished before this case opens. */
  left?: Left;
  page?: PageState;
}

export type PageState = 'loading' | 'error' | 'gone' | 'finished' | 'one-off' | 'cancelled' | 'started';

export const SCENES: readonly Scene[] = [
  { id: 'start-1-tile', label: 'Step 1, look 1: a fourth button', screen: 'start', look: 'tile', course: blank },
  { id: 'start-1-tile-picked', label: 'Step 1, look 1: A course tapped', screen: 'start', look: 'tile', course: blank, start: { how: 'course' } },
  { id: 'start-2-ask', label: 'Step 1, look 2: event or course first', screen: 'start', look: 'ask', course: blank },
  { id: 'start-2-ask-picked', label: 'Step 1, look 2: A course tapped', screen: 'start', look: 'ask', course: blank, start: { what: 'course' } },
  { id: 'start-3-after', label: 'Step 1, look 3: asked after Repeats', screen: 'start', look: 'after', course: blank, start: { how: 'repeats', every: 'week' } },
  { id: 'start-3-after-picked', label: 'Step 1, look 3: A course tapped', screen: 'start', look: 'after', course: blank, start: { how: 'repeats', every: 'week', what: 'course' } },
  { id: 'start-saving', label: 'Step 1: opening', screen: 'start', look: 'tile', course: blank, start: { how: 'course' }, status: 'saving' },
  { id: 'start-error', label: 'Step 1: 25 open events', screen: 'start', look: 'tile', course: blank, start: { how: 'course' }, stop: 'limit' },
  { id: 'start-no-page', label: 'Step 1: no page yet', screen: 'start', course: blank, gate: 'none' },
  { id: 'start-setup', label: 'Step 1: page setup not finished', screen: 'start', course: blank, gate: 'setup' },
  { id: 'start-daily', label: 'Step 1: 20 started today', screen: 'start', look: 'tile', course: blank, start: { how: 'course' }, stop: 'daily' },
  { id: 'start-helper', label: 'Step 1: helper, not a manager', screen: 'start', look: 'tile', course: blank, start: { how: 'course' }, stop: 'helper' },
  { id: 'start-signed-out', label: 'Step 1: signed out', screen: 'start', look: 'tile', course: blank, start: { how: 'course' }, status: 'signedout' },
  { id: 'start-no-signal', label: 'Step 1: no signal', screen: 'start', look: 'tile', course: blank, start: { how: 'course' }, status: 'offline' },

  { id: 'name-empty', label: '1 Name: empty', screen: 'name', course: blank },
  { id: 'name-filled', label: '1 Name: filled', screen: 'name', course: named },
  { id: 'name-error', label: '1 Name: photo refused', screen: 'name', course: { ...named, cover: null }, badPicture: true },
  { id: 'name-missing', label: '1 Name: no name typed', screen: 'name', course: { ...named, name: '' }, tried: true },
  { id: 'name-saving', label: '1 Name: saving', screen: 'name', course: named, status: 'saving' },
  { id: 'name-no-signal', label: '1 Name: no signal', screen: 'name', course: named, status: 'offline' },

  { id: 'name-signed-out', label: '1 Name: signed out', screen: 'name', course: named, status: 'signedout' },

  { id: 'dates-empty', label: '2 Dates: empty', screen: 'dates', course: named },
  { id: 'dates-filled', label: '2 Dates: every week', screen: 'dates', course: dated },
  { id: 'dates-skip', label: '2 Dates: one week skipped', screen: 'dates', course: { ...dated, skipped: [third] } },
  { id: 'dates-month', label: '2 Dates: every month', screen: 'dates', course: { ...dated, pattern: 'month', count: 4 } },
  { id: 'dates-picked', label: '2 Dates: dates I pick', screen: 'dates', course: { ...dated, pattern: 'picked', picked } },
  { id: 'dates-16', label: '2 Dates: 16 classes', screen: 'dates', course: { ...dated, count: 16 } },
  { id: 'dates-error', label: '2 Dates: date has passed', screen: 'dates', course: { ...dated, first: addDaysToKey(TODAY, -3) } },
  { id: 'dates-error-twice', label: '2 Dates: same date twice', screen: 'dates', course: { ...dated, pattern: 'picked', picked, adding: picked[1] } },
  { id: 'dates-chosen', label: '2 Dates: chosen, not added yet', screen: 'dates', course: { ...dated, pattern: 'picked', picked, adding: addDaysToKey(FIRST, 14) } },
  { id: 'dates-skip-moved', label: '2 Dates: first class moved after a skip', screen: 'dates', course: { ...dated, first: addDaysToKey(FIRST, 1), skipped: [third] } },
  { id: 'dates-answered', label: '2 Dates: how often answered in step 1 (look 3)', screen: 'dates', course: { ...named, pattern: 'week' }, asked: true },
  { id: 'dates-error-times', label: '2 Dates: ends before it starts', screen: 'dates', course: { ...dated, end: '18:30' }, tried: true },
  { id: 'dates-no-times', label: '2 Dates: no times', screen: 'dates', course: { ...dated, start: '', end: '' }, tried: true },
  { id: 'dates-error-one', label: '2 Dates: only one class', screen: 'dates', course: { ...dated, pattern: 'picked', picked: picked.slice(0, 1) }, tried: true },
  { id: 'dates-picked-passed', label: '2 Dates: a picked date has passed', screen: 'dates', course: { ...dated, pattern: 'picked', picked: [addDaysToKey(TODAY, -3), ...picked] }, tried: true },
  { id: 'dates-picked-none', label: '2 Dates: dates I pick, none yet', screen: 'dates', course: { ...named, pattern: 'picked', start: '19:30', end: '20:30' } },
  { id: 'dates-saving', label: '2 Dates: saving', screen: 'dates', course: dated, status: 'saving' },
  { id: 'dates-no-signal', label: '2 Dates: no signal', screen: 'dates', course: dated, status: 'offline' },

  { id: 'dates-signed-out', label: '2 Dates: signed out', screen: 'dates', course: dated, status: 'signedout' },
  { id: 'dates-draft-no-signal', label: '2 Dates: Finish later, no signal', screen: 'dates', course: dated, status: 'offline', refused: 'draft' },

  { id: 'teacher-empty', label: '3 Level and teacher: empty', screen: 'teacher', course: dated },
  { id: 'teacher-filled', label: '3 Level and teacher: filled', screen: 'teacher', course: taught },
  { id: 'teacher-error', label: '3 Level and teacher: could not save', screen: 'teacher', course: taught, status: 'error' },
  { id: 'teacher-saving', label: '3 Level and teacher: saving', screen: 'teacher', course: taught, status: 'saving' },
  { id: 'teacher-no-signal', label: '3 Level and teacher: no signal', screen: 'teacher', course: taught, status: 'offline' },

  { id: 'teacher-signed-out', label: '3 Level and teacher: signed out', screen: 'teacher', course: taught, status: 'signedout' },

  { id: 'price-empty', label: '4 Price: empty (can be skipped)', screen: 'price', course: { ...taught, pay: ['cash'] } },
  { id: 'price-filled', label: '4 Price: filled', screen: 'price', course: full },
  { id: 'price-late-some', label: '4 Price: join until class 3', screen: 'price', course: { ...full, late: 'upto', upTo: 3 } },
  { id: 'price-error', label: '4 Price: wrong price and link', screen: 'price', course: { ...full, price: '80 pounds', link: 'example book' }, tried: true },
  { id: 'price-ended', label: '4 Price: sign-in ends on the next save (tap Save as draft)', screen: 'price', course: full, reply: 'signedout' },
  { id: 'price-too-high', label: '4 Price: over 999', screen: 'price', course: { ...full, price: '1200' }, tried: true },
  { id: 'price-free', label: '4 Price: free', screen: 'price', course: { ...full, pay: ['free'], link: '' } },
  { id: 'price-ticket-link', label: '4 Price: ticket link picked, no link', screen: 'price', course: { ...full, pay: ['ticket_link'], link: '' }, tried: true },
  { id: 'price-missing', label: '4 Price: something missing', screen: 'price', course: { ...full, venue: null, cover: null, pay: [] }, tried: true },
  { id: 'price-not-live', label: '4 Price: publish failed', screen: 'price', course: full, status: 'error' },
  { id: 'price-draft-error', label: '4 Price: draft not saved', screen: 'price', course: full, status: 'error', act: 'later' },
  { id: 'price-draft-fails', label: '4 Price: next save fails once (tap Save as draft)', screen: 'price', course: full, reply: 'error' },
  { id: 'price-draft-saving', label: '4 Price: saving a draft', screen: 'price', course: full, status: 'saving', act: 'later' },
  { id: 'price-zero', label: '4 Price: 0 typed', screen: 'price', course: { ...full, price: '0' }, tried: true },
  { id: 'price-all-missing', label: '4 Price: everything missing', screen: 'price', course: { ...blank, pay: ['ticket_link'] }, tried: true },
  { id: 'price-signed-out', label: '4 Price: signed out', screen: 'price', course: full, status: 'signedout' },
  { id: 'price-saving', label: '4 Price: publishing', screen: 'price', course: full, status: 'saving' },
  { id: 'price-no-signal', label: '4 Price: no signal', screen: 'price', course: full, status: 'offline' },

  { id: 'done-live', label: 'Result: live', screen: 'done', course: full },
  { id: 'done-draft', label: 'Result: saved as a draft', screen: 'done', course: { ...named, ...DATES, venue: null }, result: 'draft' },
  { id: 'done-phone', label: 'Result: only on this phone', screen: 'done', course: { ...blank, name: NAME.name }, result: 'phone' },
  { id: 'done-ahead', label: 'Result: newest changes only on this phone', screen: 'done', course: full, result: 'phone', ahead: true },
  { id: 'resume-new', label: 'Back in New event: carry on', screen: 'start', look: 'tile', course: blank, left: { course: named, at: 'dates', server: false } },
  { id: 'resume-drafts', label: 'Back in My events: Drafts', screen: 'drafts', course: blank, left: { course: taught, at: 'teacher', server: true } },
  { id: 'page-filled', label: 'Course page dancers see', screen: 'public', course: full },
  { id: 'page-no-price', label: 'Course page: no price', screen: 'public', course: { ...taught, description: '', pay: ['cash'] } },
  { id: 'page-free', label: 'Course page: free', screen: 'public', course: { ...full, pay: ['free'], link: '' } },
  { id: 'page-started', label: 'Course page: started, joining closed', screen: 'public', course: { ...full, first: addDaysToKey(FIRST, -28), late: 'no', onePrice: '' }, page: 'started' },
  { id: 'page-started-one', label: 'Course page: started, one class still open', screen: 'public', course: { ...full, first: addDaysToKey(FIRST, -28), late: 'upto', upTo: 2 }, page: 'started' },
  { id: 'page-one-off', label: 'Course page: one class cancelled', screen: 'public', course: full, page: 'one-off' },
  { id: 'page-cancelled', label: 'Course page: whole course cancelled', screen: 'public', course: full, page: 'cancelled' },
  { id: 'page-finished', label: 'Course page: finished', screen: 'public', course: { ...full, first: addDaysToKey(FIRST, -70) }, page: 'finished' },
  { id: 'page-loading', label: 'Course page: loading', screen: 'public', course: full, page: 'loading' },
  { id: 'page-error', label: 'Course page: did not load', screen: 'public', course: full, page: 'error' },
  { id: 'page-not-found', label: 'Course page: draft or deleted', screen: 'public', course: full, page: 'gone' },
];

export const sceneOf = (id: string): Scene | undefined => SCENES.find((s) => s.id === id);

/** The answer the live page reads for this course (event_view_p5's own spelling). */
export function pageAnswer(eventId: string, c: CourseMake, state?: PageState) {
  const occurrences = classDates(c).map((date, i) => ({
    occurrence_id: uid(100 + i), starts_at: `${date}T${c.start}:00Z`, ends_at: `${date}T${c.end}:00Z`, local_date: date,
    timezone: 'Europe/London', is_cancelled: state === 'cancelled' || (state === 'one-off' && i === 2), cancellation_reason_label: null, is_live: false, is_past: date < TODAY, is_upcoming: date >= TODAY,
    lineup: { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] },
  }));
  const price = (kind: string, name: string, p: string) => (p ? [{ kind, name, price: p, currency: 'GBP' }] : []);
  // The class the page opens on: the next one that is on, else the last one.
  const shown = occurrences.find((o) => !o.is_past && !o.is_cancelled) ?? (state === 'cancelled' ? occurrences[0] : occurrences[occurrences.length - 1]);
  const whole = priceOf(c);
  const venue = VENUES.find((v) => v.id === c.venue?.id);
  return {
    event_id: eventId, occurrence_id: shown?.occurrence_id ?? null, has_coming_date: state !== 'finished',
    course: { finished: state === 'finished', classes: occurrences.map((o) => ({ occurrence_id: o.occurrence_id, date: o.local_date, run_no: 1, is_extra: false })) },
    event: {
      name: c.name, description: c.description.trim() || null, date: shown?.local_date ?? null, type: 'course', format: 'course',
      signup_rule: 'sign_up_first', // SD11: no course price, no late rule and no one-class price.
      late_join: whole ? { rule: c.late, up_to: c.late === 'upto' ? c.upTo : null } : null,
      timezone: 'Europe/London', city_slug: 'london-gb', location: null, status: 'published', lifecycle_status: 'live', is_published: true,
      created_by: null, cover_image_url: c.cover, photo_urls: [], music_styles: [], payment_methods: c.pay, level: c.level,
      key_times: { classes: { start: c.start, end: c.end } },
      meta_data_public: { tickets: [...price('course', 'Whole course', whole), ...price('one_class', 'One class', whole ? c.onePrice : '')] },
      actions: { ticket_url: c.link || null, website_url: null, facebook_url: null, instagram_url: null, pricing: null },
    },
    organisers: [{ id: uid(60), display_name: 'Example Bachata', avatar_url: null, href: null }], organiser_card: { slot_1: null, slot_2: null },
    occurrences, occurrence_effective: shown ?? null,
    location_default: {
      city: { id: uid(70), name: 'London', slug: 'london-gb' },
      venue: venue ? { id: venue.id, name: venue.name, address_line: venue.address, postcode: venue.postcode, timezone: 'Europe/London', linkable: false } : null,
      timezone: 'Europe/London',
    },
    attendance: { going_count: 0, interested_count: 0, current_user_status: null, preview: [] },
  };
}

/** The programme of every class: one class with the course's teachers. */
export const programmeAnswer = (c: CourseMake) => [{
  id: uid(80), title: 'Class', type: 'class', start_time: `${c.first}T${c.start}:00Z`, end_time: `${c.first}T${c.end}:00Z`, sort_order: 0, levels: c.level ? [c.level] : [], room: null,
  people: c.teachers.map((t, i) => ({ profile_id: t.id, profile_type: 'teacher', display_name: t.name, avatar_url: null, sort_order: i, level: null, nationality_code: null })),
}];
