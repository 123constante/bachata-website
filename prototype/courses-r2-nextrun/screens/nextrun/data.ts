// MOCKUP ONLY. Made-up course, people and places, and what each case starts from.
import { addDaysToKey, londonTodayKey, weekdayOfKey } from '@/lib/londonDate';
import { blankCourse, type CourseMake, type Now, type Status } from '@/modules/organiser/p3/new/course/courseMake';
import { parseEventWorkspace } from '@/modules/organiser/events/eventModel';
import { item, occ, program, wsRaw } from '@/modules/organiser/p3/screens/__tests__/wsFixtures';

export const TODAY = londonTodayKey();
export const NOW: Now = { today: TODAY, minutes: 12 * 60 };
export const NAME = 'Bachata for Beginners';
export const PAGE = { id: '00000000-0000-4000-9200-000000000060', name: 'Example Bachata', avatar_url: null };
export const VENUE = { id: '00000000-0000-4000-9200-000000000021', name: 'Example Dance Studio', neighbourhood: 'Camden', city_name: 'London', address: '1 Example Street', postcode: 'NW1 0AA' };

const poster = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800"><rect width="800" height="800" fill="#7a2a3a"/><circle cx="620" cy="190" r="230" fill="#fff" opacity=".12"/><text x="60" y="380" font-family="Arial" font-weight="700" font-size="104" fill="#fff">Bachata</text><text x="60" y="480" font-family="Arial" font-size="58" fill="#fff">for beginners</text></svg>')}`;

const lastTuesday = addDaysToKey(TODAY, -(((weekdayOfKey(TODAY) - 2 + 7) % 7) || 7));
/** The run on now started five Tuesdays ago. A finished one ended two weeks before the last Tuesday. */
const runFirst = (ended: boolean) => addDaysToKey(lastTuesday, ended ? -63 : -28);
export const runDates = (ended: boolean) => Array.from({ length: 8 }, (_, i) => addDaysToKey(runFirst(ended), i * 7));
export const nextFirst = (ended: boolean) => (ended ? addDaysToKey(lastTuesday, 21) : addDaysToKey(runDates(false)[7], 14));

export const current = (ended = false): CourseMake => ({
  ...blankCourse(),
  name: NAME, venue: { id: VENUE.id, name: VENUE.name, place: 'Camden', cityName: 'London' }, cover: poster,
  description: 'Start from zero. We go step by step, and you practise with everyone in the room.',
  pattern: 'week', first: runFirst(ended), count: 8, start: '19:30', end: '20:30', level: 'beginner',
  teachers: [{ id: '00000000-0000-4000-9200-000000000001', name: 'Ana Example' }],
  price: '80', onePrice: '12', pay: ['bank_transfer', 'cash'], link: 'https://example.com/book', rule: 'sign_up_first', late: 'upto', upTo: 2,
});

/** The next run as the flow opens it: carried over, dates and price empty. */
export const fresh = (ended = false): CourseMake => ({ ...current(ended), pattern: null, first: '', skipped: [], picked: [], price: '', onePrice: '' });

export type Screen = 'all' | 'block' | 'dates' | 'price' | 'look' | 'done' | 'public';
export interface Scene {
  id: string; label: string; screen: Screen;
  ended?: boolean;
  next?: Partial<CourseMake>;
  status?: Status; tried?: boolean; failed?: string;
  lifecycle?: 'live' | 'paused' | 'draft' | 'ended';
  cancelled?: boolean; helper?: boolean; cap?: boolean; saved?: boolean; again?: boolean;
  /** The joining rule that did not fit the new run. */
  ruleReset?: string;
}

const picked = (ended = false): Partial<CourseMake> => ({ pattern: 'week', first: nextFirst(ended), count: 8 });
const full = (ended = false): Partial<CourseMake> => ({ ...picked(ended), price: '85', onePrice: '12' });

export const SCENES: Scene[] = [
  { id: 'all', label: '1 All dates: the button', screen: 'all' },
  { id: 'all-cancelled', label: '1 All dates: a class cancelled (mocked)', screen: 'all', cancelled: true },
  { id: 'all-cap', label: '1 All dates: 30 dates already (mocked)', screen: 'all', cap: true },
  { id: 'all-paused', label: '1 All dates: paused (mocked)', screen: 'all', lifecycle: 'paused' },
  { id: 'all-draft', label: '1 All dates: draft (mocked)', screen: 'all', lifecycle: 'draft' },
  { id: 'all-helper', label: '1 All dates: team helper, no button (mocked)', screen: 'all', helper: true },
  { id: 'all-ended', label: '1 All dates: course ended (mocked)', screen: 'all', ended: true },
  { id: 'block', label: '1 Finished course block', screen: 'block', ended: true },
  { id: 'dates-empty', label: '2 Dates: nothing picked (mocked)', screen: 'dates', tried: true },
  { id: 'dates', label: '2 Dates: 8 classes', screen: 'dates', next: picked() },
  { id: 'dates-two', label: '2 Dates: 2 classes (mocked)', screen: 'dates', next: { ...picked(), count: 2 } },
  { id: 'dates-16', label: '2 Dates: 16 classes, the most (mocked)', screen: 'dates', next: { ...picked(), count: 16 } },
  { id: 'dates-fortnight', label: '2 Dates: every 2 weeks', screen: 'dates', next: { ...picked(), pattern: 'fortnight' } },
  { id: 'dates-month', label: '2 Dates: every month', screen: 'dates', next: { ...picked(), pattern: 'month' } },
  { id: 'dates-picked', label: '2 Dates: dates I pick', screen: 'dates', next: { pattern: 'picked', picked: [0, 9, 14].map((n) => addDaysToKey(nextFirst(false), n)) } },
  { id: 'dates-early', label: '2 Dates: date already taken (mocked)', screen: 'dates', next: { pattern: 'week', first: runDates(false)[7] } },
  { id: 'dates-error', label: '2 Dates: could not save (mocked)', screen: 'dates', next: picked(), status: 'error', failed: 'Could not save. Your dates are still here.' },
  { id: 'dates-offline', label: '2 Dates: no signal (mocked)', screen: 'dates', next: picked(), status: 'offline' },
  { id: 'dates-signedout', label: '2 Dates: signed out (mocked)', screen: 'dates', next: picked(), status: 'signedout' },
  { id: 'price-empty', label: '3 Price: left empty (mocked)', screen: 'price', next: picked() },
  { id: 'price', label: '3 Price: filled in', screen: 'price', next: full() },
  { id: 'price-reset', label: '3 Price: join rule changed to fit (mocked)', screen: 'price', next: { ...full(), count: 2, late: 'any' }, ruleReset: 'The run on now lets people join until class 2. This run has only 2 classes, so it now says: any time. Change it here.' },
  { id: 'price-raffle', label: '3 Price: raffle on (mocked)', screen: 'price', next: { ...full(), raffle: true } },
  { id: 'price-error', label: '3 Price: could not save (mocked)', screen: 'price', next: { ...full(), link: 'example' }, tried: true, status: 'error', failed: 'Could not save. What you typed is still here.' },
  { id: 'look', label: '4 Check the page', screen: 'look', next: full() },
  { id: 'look-16', label: '4 Check: 16 classes, course ended (mocked)', screen: 'look', ended: true, next: { ...full(true), count: 16 } },
  { id: 'look-busy', label: '4 Check: saving, slow (mocked)', screen: 'look', next: full(), status: 'saving' },
  { id: 'look-refused', label: '4 Check: save refused (mocked)', screen: 'look', next: full(), status: 'error', failed: 'Could not save. Nothing changed. What you typed is kept.' },
  { id: 'done', label: '5 Done', screen: 'done', next: full(), saved: true },
  { id: 'done-again', label: '5 Done: second tap (mocked)', screen: 'done', next: full(), saved: true, again: true },
  { id: 'all-saved', label: '5 All dates after saving', screen: 'all', next: full(), saved: true },
  { id: 'public', label: '6 Public page: next run open (mocked)', screen: 'public', next: full(), saved: true },
  { id: 'public-ended', label: '6 Public page: finished course live again (mocked)', screen: 'public', ended: true, next: full(true), saved: true },
];

/** The course as All dates reads it (made-up, in the shape of the live read). */
export function workspace(s: Scene, nextDates: string[]) {
  const dates = s.cap ? Array.from({ length: 30 }, (_, i) => addDaysToKey(lastTuesday, 7 + i * 7)) : [...runDates(!!s.ended), ...nextDates];
  return parseEventWorkspace(wsRaw(
    { name: NAME, format: 'course', category: 'class', lifecycle_status: s.lifecycle ?? (s.ended ? 'ended' : 'live'), recurrence_rule: { mode: 'weekly', weekdays: [2], interval: 1, end: { kind: 'none' } } },
    program([item('c', 'class', 'Week by week', '19:30', '20:30', [['Ana Example', 'teaching']])]),
    dates.map((d, i) => occ(d, s.cancelled && i === 6 ? 'cancelled' : 'scheduled')),
  ));
}
