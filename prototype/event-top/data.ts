// DRAWING ONLY: made-up events. Nothing here is a real person, venue or night.
type Extra = {
  name?: string; venue?: Record<string, unknown> | null; city?: boolean; description?: string | null;
  course?: boolean; promo?: boolean; past?: boolean; cancelled?: boolean; paused?: boolean;
};
const START = '2099-01-16T19:00:00Z';
const flyer = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><rect width="400" height="500" fill="#7a2040"/><rect x="14" y="14" width="372" height="472" fill="none" stroke="#f5d563" stroke-width="4"/><text x="200" y="230" font-family="Georgia" font-size="52" fill="#fff" text-anchor="middle">FRIDAY</text><text x="200" y="300" font-family="Georgia" font-size="52" fill="#f5d563" text-anchor="middle">BACHATA</text></svg>')}`;

const ABOUT = 'A friendly Friday with two classes and a party after. Come on your own or with friends, everyone rotates in class so no partner is needed. Water is free at the bar and there is a quiet corner to practise in before the doors open. Bring shoes you can turn in.';
const LONG = [ABOUT, 'What to expect:\n- Beginner class first\n- Improver class second\n- Social until late', ...Array.from({ length: 11 }, () => ABOUT)].join('\n\n').slice(0, 3500);

// Drawn stand-in faces (background, skin, hair, shirt) so the drawing shows pictures.
const face = (bg: string, skin: string, hair: string, shirt: string) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44"><rect width="44" height="44" fill="${bg}"/><path d="M7 44c1-10 8-13 15-13s14 3 15 13z" fill="${shirt}"/><ellipse cx="22" cy="20" rx="9" ry="11" fill="${skin}"/><path d="M13 19c-1-9 4-12 9-12s11 3 9 12c-2-5-4-6-9-6s-8 1-9 6z" fill="${hair}"/><circle cx="18.5" cy="21" r="1.2" fill="#222"/><circle cx="25.5" cy="21" r="1.2" fill="#222"/></svg>`);
const FACES: Record<string, string> = {
  'Ana Vale': face('#7a3b5c', '#e0a679', '#2b1a12', '#f5d563'), 'Marco Reyes': face('#2f5d8a', '#c68642', '#17100c', '#e9e4d6'),
  'Bea Lima': face('#8a5a2f', '#8d5524', '#120b08', '#d94f70'), 'Christopher Okonkwo-Fernandez': face('#3c6e47', '#6b4226', '#0d0806', '#f0f0f0'),
  'DJ Jeff': face('#444444', '#c99a6b', '#1b120c', '#222222'),
};
const person = (id: string, name: string, role = 'teacher') => ({ id, name, avatarUrl: FACES[name] ?? null, href: `/teachers/${id}`, role, profileType: role });

function snapshot(x: Extra = {}) {
  const startsAt = x.past ? '2020-01-17T19:00:00Z' : START;
  const day = startsAt.slice(0, 10);
  const occ = {
    occurrenceId: 'occ-1', startsAt, endsAt: `${day}T23:30:00Z`, localDate: day, timezone: 'Europe/London',
    isCancelled: !!x.cancelled, cancellationReasonLabel: x.cancelled ? 'Venue closed' : null,
    isLive: false, isPast: !!x.past, isUpcoming: !x.past,
    lineup: { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] },
  };
  const venue = x.venue === null ? null : {
    id: 'v1', name: 'The Copper Room', address: '12 Sample Street, London', postcode: 'EC1A 1AA', google_maps_link: 'https://maps.example/x',
    image_url: null, gallery_urls: [], transport_json: { nearest_stations: [{ station: 'Farringdon', line_names: ['Elizabeth'], walking_distance_minutes: 4 }] },
    description: null, capacity: null, floor_type: null, facilities_new: [], parking: null, wheelchair: null,
    id_required: null, cloakroom_available: null, bar_available: null, timezone: 'Europe/London', ...x.venue,
  };
  return {
    eventId: 'e1', occurrenceId: 'occ-1', version: null,
    event: {
      name: x.name ?? 'Friday Bachata', description: x.description === undefined ? ABOUT : x.description, date: day, type: 'social',
      format: x.course ? 'course' : 'recurring', category: 'party', timezone: 'Europe/London', citySlug: 'london', location: null, status: 'published',
      lifecycleStatus: x.paused ? 'paused' : 'live', backOn: x.paused ? '2099-03-01' : null, isPublished: true, createdBy: null,
      imageUrl: flyer, posterUrl: null, galleryUrls: [], musicStyles: ['Bachata', 'Salsa'], paymentMethods: null, level: null,
      keyTimes: null, metaDataPublic: {}, tickets: [],
      promoCodes: x.promo ? [{ id: 'p1', code: 'DANCE10', discount_type: 'percent', discount_amount: 10, currency: 'GBP', limit: '', valid_until: '' }] : [],
      actions: { ticketUrl: 'https://tickets.example/x', websiteUrl: null, facebookUrl: null, instagramUrl: null, whatsappLink: null, tiktokUrl: null, livestreamUrl: null, pricing: null },
    },
    organisers: [], organiserCard: { slot1: null, slot2: null }, occurrences: x.course ? [0, 1, 2, 3].map((i) => {
      const at = new Date(Date.parse(startsAt) + i * 7 * 86400000).toISOString();
      return { ...occ, occurrenceId: i ? `occ-${i + 1}` : 'occ-1', startsAt: at, localDate: at.slice(0, 10), endsAt: `${at.slice(0, 10)}T23:30:00Z` };
    }) : [occ], occurrenceEffective: occ,
    course: x.course ? { finished: !!x.past, classes: [0, 1, 2, 3].map((i) => ({
      occurrenceId: i ? `occ-${i + 1}` : 'occ-1', runNo: 1, isExtra: false,
      date: new Date(Date.parse(startsAt) + i * 7 * 86400000).toISOString().slice(0, 10),
    })) } : null,
    locationDefault: { city: x.city === false ? null : { id: 'c1', name: 'London', slug: 'london' }, venue, timezone: 'Europe/London' },
    attendance: { goingCount: 0, interestedCount: 0, currentUserStatus: null, preview: [] },
  };
}

let n = 0;
const item = (title: string, type: string, from: number, to: number, more: Record<string, unknown> = {}) => ({
  id: `s${++n}`, title, type, day: null, startMins: from, endMins: to, programIndex: n, levels: [], room: null, people: [],
  sectionId: null, sectionKind: null, sectionLabel: null, ...more,
});
const NORMAL = [
  item('Bachata class', 'class', 1155, 1200, { levels: ['open_level'], people: [person('t1', 'Ana Vale'), person('t2', 'Marco Reyes'), person('t3', 'Bea Lima'), person('t4', 'Christopher Okonkwo-Fernandez')] }),
  item('Salsa class', 'class', 1215, 1260, { levels: ['improver'], people: [person('t2', 'Marco Reyes'), person('t1', 'Ana Vale')] }),
  item('Party', 'party', 1260, 1380, { people: [person('d1', 'DJ Jeff', 'dj'), person('d2', 'Luna Park', 'dj')] }),
];
const ROOMS = ['Main room', 'Studio', 'Terrace', 'Loft'];
const BIG = Array.from({ length: 16 }, (_, i) => item(
  i % 8 === 7 ? 'Party' : `${['Sensual', 'Dominican', 'Footwork', 'Musicality'][i % 4]} class`,
  i % 8 === 7 ? 'party' : 'class', i % 8 === 7 ? 1260 : 1080 + Math.floor((i % 8) / 3) * 60, i % 8 === 7 ? 1500 : 1125 + Math.floor((i % 8) / 3) * 60,
  {
    day: i < 8 ? '2099-01-16' : '2099-01-17', room: ROOMS[i % 4],
    people: i % 8 === 7 ? [person(`d${i % 3}`, ['DJ Jeff', 'DJ Luna', 'DJ Solo'][i % 3], 'dj')]
      : i % 3 === 0 ? [person(`t${i}`, `Teacher ${i + 1}`), person(`u${i}`, 'Bea Lima'), person(`w${i}`, 'Teo Cruz')] : [person(`t${i % 10}`, `Teacher ${(i % 10) + 1}`)],
  },
));

const night = (names: string[]) => ({
  occurrenceId: 'occ-1', publicEventId: 'e1', title: 'Friday Bachata', start: START, venue: 'The Copper Room',
  winnerFirstName: names[0] ?? null, winnersCount: 5, seatsLeft: 5 - names.length, winnerNames: names,
  winnerChips: names.map((firstName) => ({ firstName, avatarUrl: null, profileSlug: null })),
});
const box = (names: string[] = []) => ({ on: true, past: false, night: night(names), pastWinners: [] });

export type Case = {
  label: string; snapshot: ReturnType<typeof snapshot>; programme: unknown[];
  raffle: unknown; strip?: unknown[]; joined?: boolean; unreachable?: boolean;
};
const make = (label: string, x: Extra = {}, more: Partial<Case> = {}): Case => ({ label, snapshot: snapshot(x), programme: NORMAL, raffle: null, ...more });

export const CASES: Record<string, Case> = {
  normal: make('Normal night', {}, { raffle: box() }),
  'long-venue': make('Long venue name', { venue: { name: 'The Very Long Named Community Arts and Dance Centre of Clerkenwell' } }),
  'no-address': make('No venue address', { venue: { address: null, postcode: null, google_maps_link: null } }),
  'no-walk': make('No walk line, no city', { venue: { transport_json: null }, city: false }),
  promo: make('Promo code', { promo: true }),
  facts: make('Parking and wheelchair facts', { venue: { parking: 'Free after 6pm on Sample Street', wheelchair: 'Step-free entrance' } }),
  past: make('Past night', { past: true }),
  cancelled: make('Cancelled night', { cancelled: true }),
  paused: make('Paused night', { paused: true }),
  'no-people': make('No teachers or DJ, one without a photo, long class name', {}, { programme: [
    item('Bachata (3 Levels) + Xbody Salsa (5 Levels)', 'class', 1170, 1230),
    item('Sensual class', 'class', 1230, 1260, { people: [person('n1', 'No Photo Nia')] }),
    item('Party (Free Entry before 8:30 PM)', 'party', 1260, 1560),
  ] }),
  'odd-rows': make('Cancelled, special, masterclass, pending teacher, time TBC', {}, { programme: [
    item('Sensual class', 'class', 1170, 1230, { cancelled: true, people: [person('t1', 'Ana Vale')] }),
    item('Footwork', 'masterclass', 1230, 1290, { addedOnly: true, people: [{ ...person('p1', 'Guest Gio'), href: null, pending: true }] }),
    { ...item('Party', 'party', 0, 0), startMins: null, endMins: null },
    item('Partnerworkandmusicalityintensive', 'class', 1290, 1350, { sectionId: 'long', sectionKind: 'class', sectionLabel: 'Advanced partnerwork and musicality in the upstairs studio' }),
  ] }),
  big: make('16 items, 4 rooms, 2 days', {}, { programme: BIG }),
  empty: make('Empty programme', {}, { programme: [] }),
  'short-about': make('Short About', { description: 'Friday class and party. All welcome.' }),
  'long-about': make('3500-character About with lists', { description: LONG }),
  'raffle-joined': make('Raffle: joined', {}, { raffle: box(), joined: true }),
  'raffle-winners': make('Raffle: many winners', {}, { raffle: box(['Sam', 'Priya', 'Leo', 'Mina']), strip: ['Sam', 'Priya', 'Leo', 'Mina', 'Ola', 'Kai'].map((firstName, i) => ({ winId: `w${i}`, firstName, avatarUrl: null, profileSlug: null })) }),
  'raffle-past': make('Raffle: past date with winners', { past: true }, { raffle: { on: true, past: true, night: null, pastWinners: [{ firstName: 'Sam' }, { firstName: 'Priya' }] } }),
  'course-raffle': make('Course raffle', { course: true }, { raffle: box() }),
  'course-joined': make('Course raffle: joined', { course: true }, { raffle: box(), joined: true }),
  'course-past': make('Course raffle: past date with winners', { course: true, past: true }, { raffle: { on: true, past: true, night: null, pastWinners: [{ firstName: 'Sam' }, { firstName: 'Priya' }] } }),
  'course-down': make('Course raffle: WhatsApp down', { course: true }, { raffle: box(), unreachable: true }),
  'raffle-down': make('Raffle: WhatsApp down', {}, { raffle: box(), unreachable: true }),
};

export const caseName = new URLSearchParams(location.search).get('case') ?? (location.hash.slice(1) in CASES ? location.hash.slice(1) : null);
export const current: Case = CASES[caseName ?? ''] ?? CASES.normal;
