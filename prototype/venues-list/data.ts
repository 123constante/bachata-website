// DRAWING ONLY: every venue, event, time and picture here is made up. Station names are real London stations.
// The screen file never imports this; main.tsx hands it in as props, the way the live page will hand in real data.
import type { VenueArea, VenueEventDay, VenueFace, VenueLink } from '@/modules/venues-list/VenuesScreen';

/** The drawing's "today" (a Monday), so the date strip reads Today 28 ... Sun 3 as the approved drawing does. */
export const TODAY = '2026-12-28';
export const TODAY_WITH_TONIGHT = '2026-12-29';

/** A made-up picture: two colours and a few soft shapes, drawn in the page (no file is fetched). */
const pic = (a: string, b: string, n: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="400" height="200" fill="url(#g)"/><circle cx="${60 + n * 37 % 280}" cy="${50 + n * 23 % 90}" r="${46 + n * 7 % 40}" fill="#fff" opacity=".13"/><circle cx="${330 - n * 29 % 250}" cy="${150 - n * 17 % 80}" r="${30 + n * 11 % 50}" fill="#000" opacity=".16"/><rect x="${n * 53 % 300}" y="150" width="140" height="60" rx="8" fill="#000" opacity=".2"/></svg>`,
  )}`;
const PAIRS: Array<[string, string]> = [
  ['#7b3fa0', '#e0667a'], ['#1f5f8b', '#58c7b0'], ['#a8442b', '#f0b35a'], ['#35407a', '#b56fd0'], ['#2c6e49', '#d7c46a'],
  ['#8a2d52', '#f08a5d'], ['#274060', '#7fa7d9'], ['#5b3a29', '#d99a6c'],
];

let n = 0;
const venue = (
  name: string, area: VenueArea, station: string | null, minutes: number | null, events: VenueEventDay[], usualDays: string[] = [], photo = true,
): VenueFace => {
  n += 1;
  const key = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return { key, name, href: `/venue-entity/${key}`, photo: photo ? pic(...PAIRS[n % PAIRS.length], n) : null, area, station, minutes, events, usualDays };
};
const ev = (date: string, time: string | null, name: string): VenueEventDay => ({ date, time, name });

export const LONDON: VenueFace[] = [
  venue('The Lantern Rooms', 'Central', 'Tottenham Court Road', 4, [ev('2026-12-29', '20:00', 'Bachata Tuesdays'), ev('2027-01-05', '20:00', 'Bachata Tuesdays')], ['Tuesday']),
  venue('Copper Fox Dance Hall', 'South', 'Vauxhall Station', 5, [ev('2026-12-29', '19:30', 'Sensual Social')], ['Tuesday']),
  // A 38-letter venue name, a 49-letter event name and a 1 minute walk.
  venue('Marigold Social Club and Rooftop Terrace', 'East', 'Hackney Central', 1, [ev('2026-12-30', '19:00', 'Midweek Bachata with live percussion and guests')], ['Wednesday']),
  // West, usually Thursdays, nothing this Thursday: pick West and Thu to see "Usually dances Thursdays".
  venue('Studio Nine', 'West', 'Hammersmith', 7, [ev('2027-01-07', '19:00', 'Thursday Bachata Class and Social')], ['Thursday']),
  venue('Palm Court', 'Central', 'Piccadilly Circus', 3, [ev('2026-12-31', '21:00', 'New Year\u2019s Eve Bachata Ball')]),
  // No station: no walk line. No time set yet.
  venue('The Old Sorting Office', 'North', null, null, [ev('2027-01-01', null, 'New Year Social')]),
  // No picture, and a station with no walking time.
  venue('Riverside Arts Club', 'South', 'Clapham Junction', null, [ev('2027-01-01', '20:00', 'First Friday Bachata')], ['Friday'], false),
  venue('Azucar Basement', 'Central', 'Leicester Square', 2, [ev('2027-01-02', '22:00', 'Saturday Bachata Night')], ['Saturday']),
  // Two events on one day: the card shows the earlier one.
  venue('Greenhouse Studios', 'North', 'Camden Town', 6, [ev('2027-01-02', '14:00', 'Bachata Bootcamp'), ev('2027-01-02', '20:30', 'Bootcamp After Party')]),
  venue('The Signal Box', 'East', 'Stratford', 8, [ev('2027-01-03', '17:00', 'Sunday Sunset Social')], ['Sunday']),
  venue('Willow Hall', 'West', 'Ealing Broadway', 9, [ev('2027-01-03', '15:00', 'Afternoon Tea Dance')]),
  venue('Kingfisher Ballroom', 'Elsewhere', 'East Croydon', 5, [ev('2027-01-09', '20:00', 'Second Saturday Social')]),
  // Quiet venues: nothing coming up.
  venue('Amber Yard', 'Central', 'Holborn', 6, []),
  venue('Bluebell Community Hall', 'North', 'Finsbury Park', 10, []),
  venue('Cedar Lounge', 'West', 'Shepherd\u2019s Bush', 4, []),
  venue('Dockside Dance Loft', 'East', 'Canary Wharf', 12, []),
  venue('Elm Street Studio', 'South', 'Brixton', 3, []),
  venue('Foxglove Function Rooms above the Old Market', 'South', 'Peckham Rye', 1, []),
  venue('Garnet Club', 'Central', 'Oxford Circus', null, []),
  venue('Harbour Lights', 'Elsewhere', null, null, [], [], false),
  venue('Indigo Arts Centre', 'North', 'Archway', 5, []),
  venue('Juniper Hall', 'West', 'Acton Town', 8, [], [], false),
  venue('Kestrel Works', 'East', 'Bethnal Green', 2, []),
  venue('Linden Rooms', 'Central', 'Angel', 7, []),
  venue('Mulberry Social', 'South', 'Elephant & Castle', 4, []),
  venue('Northgate Dance Space', 'North', 'Highbury & Islington', 9, []),
];

/** Another city with venues: no areas there, so no area picker. */
export const MANCHESTER: VenueFace[] = [
  venue('The Loom Rooms', 'Elsewhere', 'Manchester Piccadilly', 6, [ev('2026-12-30', '20:00', 'Wednesday Bachata')]),
  venue('Canal Street Studio', 'Elsewhere', 'Deansgate', 3, [ev('2027-01-02', '21:00', 'Saturday Social')]),
  venue('Mill Yard', 'Elsewhere', null, null, []),
];

export const CARDS: VenueLink[] = [
  { id: 'dancers', title: 'Dancers', href: '/dancers' },
  { id: 'djs', title: 'DJs', href: '/djs' },
  { id: 'organisers', title: 'Organisers', href: '/organisers' },
];
export const LINKS: VenueLink[] = [
  { id: 'teachers', title: 'Teachers', href: '/teachers' },
  { id: 'vendors', title: 'Vendors', href: '/vendors' },
  { id: 'video', title: 'Video', href: '/videographers' },
];
