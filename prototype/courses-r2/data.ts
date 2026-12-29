// DRAWING ONLY. Made-up events for one Tuesday: a course not started, a course running, a weekly class, a party.
export const DAY = '2027-01-05';

export const COURSES: Record<string, { starts?: string; n?: number; of: number }> = {
  'made-up-1': { starts: 'Tue 5 Jan', of: 6 },
  'made-up-2': { n: 3, of: 6 },
};

// A made-up poster: two colours and a shape, no words.
const poster = (a: string, b: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="${a}"/><circle cx="135" cy="70" r="58" fill="${b}"/><path d="M0 200 Q90 90 200 165 V200 Z" fill="#111" opacity=".35"/></svg>`)}`;

type Slot = [start: string, end: string] | null;
const row = (n: number, name: string, location: string, classes: Slot, party: Slot, colours: [string, string]) => ({
  event_id: `made-up-${n}`,
  occurrence_id: `made-up-occurrence-${n}`,
  slug: `made-up-${n}`,
  name,
  location,
  instance_date: DAY,
  photo_url: [poster(...colours)],
  key_times: {
    ...(classes ? { classes: { active: true, start: classes[0], end: classes[1] } } : {}),
    ...(party ? { party: { active: true, start: party[0], end: party[1] } } : {}),
  },
  meta_data: {},
  start_time: `${DAY} ${(classes ?? party)![0]}:00+00`,
  end_time: `${DAY} ${(party ?? classes)![1]}:00+00`,
  occurrence_starts_at: `${DAY}T${(classes ?? party)![0]}:00+00:00`,
  occurrence_ends_at: `${DAY}T${(party ?? classes)![1]}:00+00:00`,
  class_start: classes?.[0] ?? '',
  class_end: classes?.[1] ?? '',
  party_start: party?.[0] ?? '',
  party_end: party?.[1] ?? '',
  city_timezone: 'Europe/London',
  city_slug: 'london-gb',
  has_timed_session: true,
  is_cancelled: false,
});

export const ROWS = [
  row(1, 'Bachata From Zero: Six Week Beginners Course', 'The Lantern Rooms, Camden Town', ['19:00', '20:00'], null, ['#7a2048', '#f4a259']),
  row(2, 'Sensual Bachata Improvers Progressive Course', 'Riverside Community Hall, Vauxhall', ['20:00', '21:00'], null, ['#1f4e5f', '#8fd6bd']),
  row(3, 'Tuesday Bachata Class for Beginners and Improvers', 'The Copper Kettle Basement, Shoreditch', ['19:00', '20:00'], null, ['#3b2c85', '#e98ac0']),
  row(4, 'Midweek Bachata and Salsa Social with Two Rooms', 'Harbour Lights Ballroom, Canary Wharf', null, ['21:00', '23:30'], ['#5a1a1a', '#f4c673']),
];
