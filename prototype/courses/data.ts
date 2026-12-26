// MOCKUP ONLY: every name, date and price here is made up.
export type Case = 'new' | 'running' | 'cancelled' | 'nolink' | 'finished' | 'long' | 'search' | 'classes';
export const CASES: Record<Case, string> = {
  new: 'Course page: not started',
  running: 'Course page: class 3 of 8',
  cancelled: 'Course page: a class cancelled',
  nolink: 'Course page: no booking link',
  finished: 'Course page: finished',
  long: 'Course page: 16 classes',
  search: 'Search',
  classes: 'Classes page',
};
export const kind = (location.hash.slice(1) as Case) || 'new'; // a plain #name: the only address part a shared link keeps

const DAY = 86400000;
/** The Tuesday `weeks` weeks from the next one. */
const tuesday = (weeks: number) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + ((9 - d.getDay()) % 7 || 7) + weeks * 7);
  return new Date(d.getTime()).toISOString().slice(0, 10);
};

const total = kind === 'long' ? 16 : 8;
/** How many classes are already over. */
const done = kind === 'finished' ? total : kind === 'running' || kind === 'cancelled' ? 2 : 0;

export const extraDates = new Set<string>();

const row = (date: string, i: number, isPast: boolean, isCancelled = false) => ({
  occurrenceId: `occ-${i}`,
  startsAt: `${date}T20:00:00Z`,
  endsAt: `${date}T21:30:00Z`,
  localDate: date,
  timezone: 'Europe/London',
  isCancelled,
  cancellationReasonLabel: null,
  isLive: false,
  isPast,
  isUpcoming: !isPast,
  lineup: { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] },
});

export const occurrences = Array.from({ length: total }, (_, i) =>
  row(tuesday(i - done), i + 1, i < done, kind === 'cancelled' && i === 3),
);
if (kind === 'cancelled') {
  const extra = row(tuesday(total - done), total + 1, false);
  occurrences.push(extra);
  extraDates.add(extra.localDate);
}

export const sessions = [{ title: 'Sensual basics', teacher: 'Alex Lee' }];

export const bookUrl = kind === 'nolink' ? null : 'https://example.com/book';

const next = occurrences.find((o) => !o.isPast && !o.isCancelled) ?? occurrences[occurrences.length - 1];

export const snapshot = {
  eventId: 'demo-course',
  occurrenceId: next.occurrenceId,
  event: {
    name: 'Bachata for Beginners', description: 'A course from the very first step. No partner needed.', date: next.localDate, type: 'course', signupRule: 'sign_up_first',
    timezone: 'Europe/London', citySlug: 'london-gb', location: null, status: 'published', lifecycleStatus: 'live', isPublished: true,
    createdBy: null, imageUrl: null, posterUrl: null, galleryUrls: [], musicStyles: [], paymentMethods: null, level: 'beginner',
    keyTimes: null, metaDataPublic: {}, tickets: [], promoCodes: [],
    actions: { ticketUrl: bookUrl, websiteUrl: null, facebookUrl: null, instagramUrl: null, whatsappLink: null, tiktokUrl: null, livestreamUrl: null, pricing: null },
  },
  organisers: [], organiserCard: { slot1: null, slot2: null }, occurrences, occurrenceEffective: next,
  locationDefault: { city: null, venue: null, timezone: 'Europe/London' },
  attendance: { goingCount: 0, interestedCount: 0, currentUserStatus: null, preview: [] },
};

const result = (id: string, name: string, course: { state: 'coming' | 'running' | 'finished'; n?: number; of?: number; date?: string }) => ({
  id, name, poster_url: null, city_slug: 'london-gb', event_type: 'course', start_time: course.date ? `${course.date}T20:00:00Z` : null,
  is_ended: course.state === 'finished', course,
});

export const search = {
  query: 'course', organisers: [], teachers: [], djs: [], dancers: [], venues: [], vendors: [], cities: [], did_you_mean: null,
  events: [
    result('demo-course', 'Bachata for Beginners', { state: 'coming', date: tuesday(0) }),
    result('demo-2', 'Sensual Level 2', { state: 'running', n: 3, of: 8, date: tuesday(0) }),
    result('demo-3', 'Footwork Month', { state: 'finished' }),
  ],
  total_count: 3, event_count: 3,
};

export const startingSoon = [
  { id: 'demo-course', name: 'Bachata for Beginners', start: tuesday(0), classes: 8, where: 'Camden' },
  { id: 'demo-4', name: 'First Steps in Bachata', start: tuesday(1), classes: 6, where: 'Clapham' },
];

export const todayKey = new Date(Date.now()).toISOString().slice(0, 10);
export const oneDay = DAY;
