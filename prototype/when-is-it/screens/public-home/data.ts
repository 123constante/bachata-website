// MOCKUP ONLY: every name, date and place here is made up. Stored formats follow the snapshot the event page parses.
import { addDays, saturdaysFrom, TODAY } from '../../shared/dates';
import { onRpc } from '../../shared/rpc';

export type PublicCase = 'pub-many' | 'pub-one' | 'pub-none' | 'pub-cancelled' | 'pub-past';

interface Night { date: string; cancelled?: string; past?: boolean }

export const EVENT_NAME = 'Example Saturday Social';
export const LAST_NIGHT_NONE = '2026-12-19';
export const LAST_NIGHT_PAST = '2026-12-26';

const NIGHTS: Record<PublicCase, { nights: Night[]; shown: string | null }> = {
  'pub-many': { nights: saturdaysFrom(TODAY, 8).map((date) => ({ date })), shown: null },
  'pub-one': { nights: [{ date: TODAY }], shown: null },
  // No coming night. The page says "No date announced yet. Your last night was ..." (approved page, line 427).
  'pub-none': { nights: [{ date: LAST_NIGHT_NONE, past: true }], shown: null },
  'pub-cancelled': {
    // The night on screen (the first coming one) is the cancelled one; later nights stay on.
    nights: saturdaysFrom(TODAY, 4).map((date, i) => (i === 0 ? { date, cancelled: 'Venue closed' } : { date })),
    shown: null,
  },
  // Old link: the last night was Sat 26 Dec 2026, already happened. No coming date.
  'pub-past': { nights: [{ date: LAST_NIGHT_PAST, past: true }], shown: LAST_NIGHT_PAST },
};

/** Stored-format day label for the mockup copy, e.g. "Sat 26 Dec 2026". */
export const fmtDay = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

let current: PublicCase = 'pub-many';
export const setPublicCase = (c: PublicCase) => { current = c; };
export const currentPublicCase = () => current;

const LONDON_TIME = { start: 'T21:00:00Z', end: 'T01:00:00Z' };

function occurrenceOf(n: Night) {
  const endDate = addDays(n.date, 1);
  return {
    occurrenceId: `occ-${n.date}`,
    startsAt: `${n.date}${LONDON_TIME.start}`,
    endsAt: `${endDate}${LONDON_TIME.end}`,
    localDate: n.date,
    timezone: 'Europe/London',
    isCancelled: !!n.cancelled,
    cancellationReasonLabel: n.cancelled ?? null,
    isLive: false,
    isPast: !!n.past,
    isUpcoming: !n.past,
    lineup: { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] },
  };
}

/** The snapshot the event page reads, in its own camelCase shape (wire() turns it into the server's snake_case). */
export function snapshotFor(c: PublicCase) {
  const { nights, shown } = NIGHTS[c];
  const occurrences = nights.map(occurrenceOf); // server order: coming first, then past
  const coming = occurrences.find((o) => o.isUpcoming) ?? null;
  const effective = shown ? occurrences.find((o) => o.localDate === shown) ?? null : coming;
  return {
    eventId: `mockup-${c}`,
    occurrenceId: effective?.occurrenceId ?? null,
    event: {
      name: EVENT_NAME, description: 'A friendly bachata night. Come on your own.', date: effective?.localDate ?? null,
      type: 'party', format: 'recurring', timezone: 'Europe/London', citySlug: 'london-gb', location: null,
      status: 'published', lifecycleStatus: 'live', isPublished: true, endedOn: null, ranFrom: null,
      signupRule: null, level: 'beginner', createdBy: null, imageUrl: null, posterUrl: null, galleryUrls: [],
      musicStyles: ['Bachata'], paymentMethods: null, keyTimes: null, metaDataPublic: {}, tickets: [], promoCodes: [],
      actions: { ticketUrl: null, websiteUrl: null, facebookUrl: null, instagramUrl: null, whatsappLink: null, tiktokUrl: null, livestreamUrl: null, pricing: null },
    },
    organisers: [], organiserCard: { slot1: null, slot2: null }, occurrences,
    occurrenceEffective: effective,
    locationDefault: { city: null, venue: null, timezone: 'Europe/London' },
    attendance: { goingCount: 0, interestedCount: 0, currentUserStatus: null, preview: [] },
  };
}

// The page parses the server's snake_case spelling (citySlug is city_slug).
export const wire = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(wire)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase()), wire(x)]))
    : v;

// Registered at import time. The event page asks for its snapshot once per case.
onRpc('event_view_p5', () => wire(snapshotFor(current)));

// Answers the other reads the real page makes, so the console stays clean. Shapes follow the real hooks:
// raffle_event_box_v1 = {on, past, night, pastWinners} (src/hooks/useRaffleEventBox.ts); off = no raffle box.
onRpc('raffle_event_box_v1', () => ({ on: false, past: false, night: null, pastWinners: [] }));
// A list read: an empty guest list, never an object (the page calls .filter on it).
onRpc('get_event_guest_list', () => []);
// The "Who's going" box (live since 14 Dec): nobody yet, for whichever nights are asked about.
const nobody = (args: unknown) => ((args as { p_occurrence_ids?: string[] } | undefined)?.p_occurrence_ids ?? []).map((occurrence_id) => ({ occurrence_id, going_count: 0, people: [] }));
onRpc('get_nights_going_people_v1', nobody);
onRpc('get_nights_going_v1', nobody);
