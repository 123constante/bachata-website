// MOCKUP ONLY: every name, date and price here is made up.
import { useSyncExternalStore } from 'react';
import { courseLadderModel } from '@/modules/event-page/bento/blocks/courseLadderModel';
import { courseBooking, type CourseBookingView } from './views/courseBooking';
import type { CoursePriceValues } from './views/CoursePricePage';

export const CASES = {
  open: 'Dancer 1: not started, two prices',
  running: 'Dancer 2: started, can still join',
  last: 'Dancer 3: last class to join at',
  closed: 'Dancer 4: joining has closed',
  closedone: 'Dancer 5: closed, one class still sold',
  anytime: 'Dancer 6: one price, join any time',
  nolink: 'Dancer 7: no booking link',
  dropin: 'Dancer 8: drop-in course',
  nothing: 'Dancer 9: nothing typed (as today)',
  org: 'Organiser 1: edit screen (tap Price)',
  orgnew: 'Organiser 2: price screen, empty',
  orgfilled: 'Organiser 3: price screen, filled in',
  orgbad: 'Organiser 4: not a number (tap Save)',
  orgfail: 'Organiser 5: save fails (tap Save)',
  orgdropin: 'Organiser 6: drop-in course',
  orglocked: 'Organiser 7: prices set by the team',
  saved: 'Dancer: the page after the organiser saves',
} as const;
export type Case = keyof typeof CASES;

const LINK = 'https://example.com/book-bachata';
const NONE: CoursePriceValues = { course: '', oneClass: '', late: 'unset', upTo: 2 };
const FULL: CoursePriceValues = { course: '64', oneClass: '10', late: 'upto', upTo: 3 };

interface Scene { done: number; values: CoursePriceValues; link: string | null; dropIn: boolean; locked: boolean }
const scene = (p: Partial<Scene>): Scene => ({ done: 0, values: FULL, link: LINK, dropIn: false, locked: false, ...p });
const SCENES: Record<Exclude<Case, 'saved'>, Scene> = {
  open: scene({}),
  running: scene({ done: 1 }),
  last: scene({ done: 2 }),
  closed: scene({ done: 4, values: { ...FULL, oneClass: '' } }),
  closedone: scene({ done: 2, values: { ...FULL, late: 'no' } }),
  anytime: scene({ done: 3, values: { course: '56', oneClass: '', late: 'any', upTo: 2 } }),
  nolink: scene({ link: null }),
  dropin: scene({ done: 2, values: { course: '', oneClass: '10', late: 'unset', upTo: 2 }, link: null, dropIn: true }),
  nothing: scene({ done: 2, values: NONE }),
  org: scene({ values: NONE }),
  orgnew: scene({ values: NONE, link: null }),
  orgfilled: scene({}),
  orgbad: scene({ values: { ...FULL, course: 'sixty four' } }),
  orgfail: scene({}),
  orgdropin: scene({ values: { ...NONE, oneClass: '10' }, link: null, dropIn: true }),
  orglocked: scene({ locked: true }),
};

// ---- the drawing's memory: which case is on screen, what the organiser saved and what is typed but not saved ----
const first = ((location.hash.slice(1) as Case) in CASES ? location.hash.slice(1) : 'open') as Case;
let state = { rev: 0, kind: first, ...SCENES[first === 'saved' ? 'orgfilled' : first], draft: SCENES[first === 'saved' ? 'orgfilled' : first].values };
const subs = new Set<() => void>();
const put = (next: Partial<typeof state>) => { state = { ...state, ...next }; subs.forEach((f) => f()); };
export const useDrawing = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
export const drawing = () => state;
/** 'saved' keeps what the organiser saved a moment ago; every other case starts from its own made-up facts. */
export const showCase = (kind: Case) => put(kind === 'saved' ? { kind, done: 0, rev: state.rev + 1 } : { kind, ...SCENES[kind], draft: SCENES[kind].values, rev: state.rev + 1 });
export const saveValues = (values: CoursePriceValues) => put({ values, draft: values });
/** The link screen already exists in the app, so the drawing only flips between "has a link" and "no link". */
export const flipLink = () => put({ link: state.link ? null : LINK });
export const keepDraft = (draft: CoursePriceValues) => put({ draft });
export const isOrganiser = (kind: Case) => kind.startsWith('org');

/** The Tuesday `weeks` weeks from the next one. */
const tuesday = (weeks: number) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + ((9 - d.getDay()) % 7 || 7) + weeks * 7);
  return d.toISOString().slice(0, 10);
};

const total = 8;
export const occurrencesOf = (done: number) => Array.from({ length: total }, (_, i) => ({
  occurrenceId: `occ-${i + 1}`,
  startsAt: `${tuesday(i - done)}T20:00:00Z`,
  endsAt: `${tuesday(i - done)}T21:30:00Z`,
  localDate: tuesday(i - done),
  timezone: 'Europe/London',
  isCancelled: false,
  cancellationReasonLabel: null,
  isLive: false,
  isPast: i < done,
  isUpcoming: i >= done,
  lineup: { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] },
}));

const shortDate = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export const classDatesOf = (done: number) => occurrencesOf(done).map((o) => shortDate(o.localDate));
const price = (t: string) => (t.trim() === '' || Number.isNaN(Number(t)) ? null : Number(t));

/** What the page says for the case on screen: the app's own rule, fed the made-up facts. */
export function bookingView(s: typeof state): CourseBookingView {
  const { rows } = courseLadderModel(occurrencesOf(s.done) as never);
  const next = rows.find((r) => r.isNext);
  const dates = classDatesOf(s.done);
  return courseBooking({
    coursePrice: price(s.values.course), oneClassPrice: price(s.values.oneClass), late: s.values.late, upTo: s.values.upTo,
    upToDate: dates[s.values.upTo - 1] ?? null, classCount: total, nextClass: next?.weekNumber ?? null, hasLink: !!s.link, dropIn: s.dropIn,
  });
}

export function snapshotOf(s: typeof state) {
  const occurrences = occurrencesOf(s.done);
  const next = occurrences[s.done];
  return {
    eventId: `demo-${s.kind}-${s.rev}`,
    occurrenceId: next.occurrenceId,
    event: {
      name: 'Bachata for Beginners', description: 'A course from the very first step. No partner needed.', date: next.localDate, type: 'course', signupRule: s.dropIn ? 'drop_in' : 'sign_up_first',
      timezone: 'Europe/London', citySlug: 'london-gb', location: null, status: 'published', lifecycleStatus: 'live', isPublished: true,
      createdBy: null, imageUrl: null, posterUrl: null, galleryUrls: [], musicStyles: [], paymentMethods: null, level: 'beginner',
      keyTimes: null, metaDataPublic: {}, tickets: [], promoCodes: [],
      actions: { ticketUrl: s.link, websiteUrl: null, facebookUrl: null, instagramUrl: null, whatsappLink: null, tiktokUrl: null, livestreamUrl: null, pricing: null },
    },
    organisers: [], organiserCard: { slot1: null, slot2: null }, occurrences, occurrenceEffective: next,
    locationDefault: { city: null, venue: null, timezone: 'Europe/London' },
    attendance: { goingCount: 0, interestedCount: 0, currentUserStatus: null, preview: [] },
  };
}

export const workspaceOf = (s: typeof state) => ({
  series: { id: 's1', version: 1, format: 'course', name: 'Bachata for Beginners', lifecycle_status: 'live', recurrence_rule: { mode: 'weekly', interval: 1, weekdays: [2], end: { kind: 'none' } }, default_venue_id: null, default_city_id: null, default_description: 'A course from the very first step.', default_cover_image_url: null, default_ticket_url: s.link, default_local_start_time: '20:00', default_duration: null, passes: null, payment_methods: null, default_start_date: tuesday(0), created_at: null },
  program: [], gallery: [], musicStyles: ['Sensual'], organiserIds: [], endedOn: null, dates: [],
});
