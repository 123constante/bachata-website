// MOCKUP ONLY: every name, date and price here is made up.
export const CASES = {
  open: 'Page: not started',
  running: 'Page: class 3, can still join',
  closed: 'Page: joining has closed',
  nolate: 'Page: no late joining',
  nolink: 'Page: no booking link',
  nothing: 'Page: nothing typed (as today)',
  org: 'Organiser: edit screen (tap Price)',
  orgfail: 'Organiser: save fails',
  admin: 'Admin: same three boxes',
} as const;
export type Case = keyof typeof CASES;
export const kind = (location.hash.slice(1) as Case) || 'open';

/** The Tuesday `weeks` weeks from the next one. */
const tuesday = (weeks: number) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + ((9 - d.getDay()) % 7 || 7) + weeks * 7);
  return d.toISOString().slice(0, 10);
};

const total = 8;
const done = kind === 'closed' ? 4 : kind === 'running' || kind === 'nolate' ? 2 : 0;

export const booking = kind === 'nothing' ? undefined : {
  price: '\u00a364 for the course \u00b7 \u00a310 for one class',
  late: kind === 'nolate' ? (done ? 'New joiners can\u2019t start mid-course.' : null)
    : kind === 'closed' ? 'Joining has closed for this run.' : 'You can join late, up to class 3.',
};

export const bookUrl = kind === 'nolink' ? null : 'https://example.com/book';
export const ticketLabel = booking ? 'BOOK WITH THE ORGANISER' : 'TICKETS';

export const occurrences = Array.from({ length: total }, (_, i) => ({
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

const next = occurrences[done];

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

export const workspace = {
  series: { id: 's1', version: 1, format: 'course', name: 'Bachata for Beginners', lifecycle_status: 'live', recurrence_rule: { mode: 'weekly', interval: 1, weekdays: [2], end: { kind: 'none' } }, default_venue_id: null, default_city_id: null, default_description: 'A course from the very first step.', default_cover_image_url: null, default_ticket_url: 'https://example.com/book', default_local_start_time: '20:00', default_duration: null, passes: null, payment_methods: null, default_start_date: tuesday(0), created_at: null },
  program: [], gallery: [], musicStyles: ['Sensual'], organiserIds: [], endedOn: null, dates: [],
};
