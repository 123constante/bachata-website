// MOCKUP ONLY: every name, place, price and picture here is made up.

export type CardKind = 'art' | 'unsure' | 'changed' | 'cancelled' | 'moved' | 'same' | 'dates' | 'new' | 'manual' | 'saved';
export type ReadState = 'ready' | 'reading' | 'failed' | 'stuck';

export type Item = {
  id: string;
  kind: CardKind;
  name: string;
  when: string;
  state: ReadState;
  flyer: string;
  datePassed?: boolean;
  cancelled?: boolean;
  unknownVenue?: boolean;
};

/** A made-up flyer picture: flat colour, big words. */
export function flyerArt(title: string, hue: number): string {
  const line = (y: number, size: number, text: string) =>
    `<text x="150" y="${y}" font-family="sans-serif" font-weight="700" font-size="${size}" fill="#fff" text-anchor="middle">${text}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400"><rect width="300" height="400" fill="hsl(${hue},55%,32%)"/>${line(50, 18, 'EXAMPLE FLYER')}${line(130, title.length > 14 ? 24 : 30, title)}${line(175, 17, 'GUEST ALEX EXAMPLE')}${line(210, 24, '8PM - 1AM')}${line(260, 20, 'THE SAMPLE HALL')}${line(295, 14, 'TWO CLASSES + SOCIAL')}${line(340, 24, '&#163;12 on the door')}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const item = (id: string, kind: CardKind, name: string, when: string, hue: number, more: Partial<Item> = {}): Item => ({
  id, kind, name, when, state: 'ready', flyer: flyerArt(name.toUpperCase().slice(0, 19), hue), ...more,
});

// Newest first.
export const CARDS: Item[] = [
  item('art', 'art', 'Friday Fusion', 'Fri 8 Jan', 14),
  item('changed', 'changed', 'Sunday Social', 'Sun 10 Jan', 210),
  item('new', 'new', 'Moonlight Social', 'Sat 16 Jan', 285),
  item('unsure', 'unsure', 'Bachata Night', 'Thu 7 Jan', 160),
  item('cancelled', 'cancelled', 'Tuesday Practice', 'Tue 12 Jan', 340),
  item('moved', 'moved', 'Harbour Party', 'Sat 23 Jan', 190),
  item('same', 'same', 'Midweek Moves', 'Wed 13 Jan', 45),
  item('dates', 'dates', 'Saturday Socials', '31 dates', 255),
  item('passed', 'new', 'New Year Warm Up', 'Sat 26 Dec', 100, { datePassed: true }),
  item('venue', 'new', 'Riverside Rooftop', 'Sat 30 Jan', 25, { unknownVenue: true }),
  item('manual', 'manual', 'Shared picture', 'Not read', 220),
  item('saved', 'saved', 'Friday Fusion', 'Fri 1 Jan', 14),
];

const byId = (id: string) => CARDS.find((c) => c.id === id)!;

export function listFor(kind: string): Item[] {
  if (kind === 'empty') return [];
  if (kind === 'states') {
    return [
      { ...byId('art'), id: 'reading', state: 'reading', name: 'New flyer', when: 'Shared just now' },
      byId('art'),
      { ...byId('manual'), id: 'failed', state: 'failed', name: 'Shared picture', when: 'Shared today' },
      { ...byId('manual'), id: 'stuck', state: 'stuck', name: 'Shared picture', when: 'Shared 5 minutes ago' },
      byId('passed'),
      { ...byId('cancelled'), cancelled: true },
    ];
  }
  if (kind === 'many') {
    return Array.from({ length: 124 }, (_, i) => ({ ...CARDS[i % 4], id: `${CARDS[i % 4].id}-${i}`, name: `${CARDS[i % 4].name} ${i + 1}` }));
  }
  return CARDS.slice(0, 3);
}

export const VENUES = [
  { name: 'The Sample Hall', city: 'London' },
  { name: 'Example Dance Studio', city: 'London' },
  { name: 'Placeholder Social Club', city: 'Bristol' },
];

export const NIGHTS = [
  { id: 'n1', name: 'Bachata Night at The Sample Hall', when: 'Thursdays, 7:30pm' },
  { id: 'n2', name: 'Bachata Night at Example Studio', when: 'First Thursday, 8pm' },
  { id: 'n3', name: 'Bachata Social Night', when: 'Saturdays, 9pm' },
];

/** Dates that already carry their own picture: never replaced unless ticked. */
export const OWN_PICTURE_DATES = ['Fri 15 Jan', 'Fri 29 Jan'];

export type Change = { id: string; field: string; now: string; flyer: string; y: number };
export const CHANGES: Change[] = [
  { id: 'time', field: 'Time', now: '7pm to 12am', flyer: '8pm to 1am', y: 51 },
  { id: 'venue', field: 'Venue', now: 'Example Dance Studio, London', flyer: 'The Sample Hall, London', y: 65 },
  { id: 'guest', field: 'People and guest', now: 'DJ Sample', flyer: 'DJ Sample, guest Alex Example', y: 40 },
  { id: 'price', field: 'Price', now: '\u00a310 on the door', flyer: '\u00a312 on the door', y: 89 },
  { id: 'name', field: 'Name', now: 'Sunday Social', flyer: 'Sunday Social: Winter Edition', y: 26 },
  { id: 'words', field: 'Description', now: 'Classes then social dancing.', flyer: 'Two classes, then social dancing until late. Card and cash taken.', y: 76 },
];
/** A change to these asks who gets emailed before it saves. */
export const ASKS_EMAIL = ['time', 'venue'];
export const PLACES_HELD = 12;

export type DateRow = { id: string; label: string; guest: string; gone?: 'Past' | 'Cancelled' };
export const DATE_ROWS: DateRow[] = Array.from({ length: 31 }, (_, i) => {
  const day = new Date(Date.UTC(2026, 11, 19 + i * 7));
  const label = day.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const guest = ['DJ Sample', 'Alex Example', 'Sam Placeholder', 'No guest yet'][i % 4];
  return { id: `d${i}`, label, guest, gone: i < 2 ? 'Past' : i === 5 ? 'Cancelled' : undefined };
});

export type Field = { id: string; label: string; value: string; check?: boolean; long?: boolean };
export const NEW_FIELDS: Field[] = [
  { id: 'name', label: 'Name', value: 'Moonlight Social' },
  { id: 'date', label: 'Date', value: 'Sat 16 Jan' },
  { id: 'time', label: 'Time', value: '8pm to 1am', check: true },
  { id: 'price', label: 'Price', value: '\u00a312 on the door', check: true },
  { id: 'words', label: 'Description', value: 'Classes, then social dancing until late.', long: true },
];
