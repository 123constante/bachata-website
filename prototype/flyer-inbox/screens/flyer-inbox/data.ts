// MOCKUP ONLY: every name, place, price and picture here is made up.

/** A made-up flyer picture: flat colour, big words. `crop` cuts out the strip a value was read from. */
export function flyerArt(title: string, hue: number, crop?: readonly [number, number]): string {
  const line = (y: number, size: number, text: string) =>
    `<text x="150" y="${y}" font-family="sans-serif" font-weight="700" font-size="${size}" fill="#fff" text-anchor="middle">${text}</text>`;
  const box = crop ? `width="300" height="${crop[1]}" viewBox="0 ${crop[0]} 300 ${crop[1]}"` : 'width="300" height="400" viewBox="0 0 300 400"';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" ${box}><rect width="300" height="400" fill="hsl(${hue},55%,32%)"/>${line(50, 18, 'EXAMPLE FLYER')}${line(130, title.length > 14 ? 24 : 30, title)}${line(175, 17, 'GUEST ALEX EXAMPLE')}${line(210, 24, '8PM - 1AM')}${line(260, 20, 'THE SAMPLE HALL')}${line(295, 14, 'TWO CLASSES + SOCIAL')}${line(340, 24, '&#163;12 on the door')}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export type EventRef = { name: string; venue: string; when: string; day: string; next: string[] };
export const EVENTS: Record<string, EventRef> = {
  ff: { name: 'Friday Fusion', venue: 'The Sample Hall', when: 'Fridays, 8pm', day: 'Friday', next: ['Fri 8 Jan', 'Fri 15 Jan', 'Fri 22 Jan'] },
  ss: { name: 'Sunday Social', venue: 'Example Dance Studio', when: 'Sundays, 7pm', day: 'Sunday', next: ['Sun 10 Jan', 'Sun 17 Jan', 'Sun 24 Jan'] },
  tp: { name: 'Tuesday Practice', venue: 'Example Dance Studio', when: 'Tuesdays, 7:30pm', day: 'Tuesday', next: ['Tue 12 Jan', 'Tue 19 Jan', 'Tue 26 Jan'] },
  hp: { name: 'Harbour Party', venue: 'Placeholder Social Club', when: 'One date: Sat 23 Jan', day: '', next: ['Sat 23 Jan'] },
  sat: { name: 'Saturday Socials', venue: 'The Sample Hall', when: 'Saturdays, 9pm', day: 'Saturday', next: ['Sat 2 Jan', 'Sat 9 Jan', 'Sat 16 Jan'] },
  n1: { name: 'Bachata Night at The Sample Hall', venue: 'The Sample Hall', when: 'Thursdays, 7:30pm', day: 'Thursday', next: ['Thu 7 Jan', 'Thu 14 Jan', 'Thu 21 Jan'] },
  n2: { name: 'Bachata Night at Example Studio', venue: 'Example Dance Studio', when: 'First Thursday, 8pm', day: 'first Thursday', next: ['Thu 7 Jan', 'Thu 4 Feb', 'Thu 4 Mar'] },
  n3: { name: 'Bachata Social Night', venue: 'Placeholder Social Club', when: 'Saturdays, 9pm', day: 'Saturday', next: ['Sat 9 Jan', 'Sat 16 Jan', 'Sat 23 Jan'] },
};
export const NOT_SURE = ['n1', 'n2', 'n3'];

export type Kind = 'cancel' | 'moved' | 'changed' | 'art' | 'dates' | 'new' | 'unsure' | 'unread' | 'reading';
export type Item = {
  id: string; kind: Kind; title: string; hue: number; date: string; what: string;
  tone: '' | 'red' | 'amb' | 'grn';
  words?: string; ev?: string; name?: string; to?: string;
  /** One tap on the inbox row saves it. */
  quick?: boolean;
  sold?: number;
  /** Set once the person has chosen the event: the date is still to be picked. */
  needDate?: boolean;
  /** Nothing could be read, so the boxes start empty. */
  blank?: boolean;
};

/** Urgent first: cancelled and moved, then changes, then the rest. */
export function freshItems(): Item[] {
  return [
    { id: 'cancel', kind: 'cancel', words: 'Sorry all, no practice this Tuesday. See you the week after!', ev: 'tp', date: 'Tue 12 Jan', title: 'TUESDAY PRACTICE', hue: 340, what: 'Flyer says cancelled', tone: 'red' },
    { id: 'moved', kind: 'moved', words: 'Harbour Party is now on the 30th. Same place!', ev: 'hp', date: 'Sat 23 Jan', to: 'Sat 30 Jan', title: 'HARBOUR PARTY', hue: 190, what: 'Flyer says moved to Sat 30 Jan', tone: 'red' },
    { id: 'changed', kind: 'changed', words: 'New flyer for Sunday. Please update it, thanks!', ev: 'ss', date: 'Sun 10 Jan', title: 'SUNDAY SOCIAL', hue: 210, what: '6 things differ', tone: 'amb' },
    { id: 'art', kind: 'art', ev: 'ff', date: 'Fri 8 Jan', title: 'FRIDAY FUSION', hue: 14, what: 'New picture, nothing else differs', tone: 'grn', quick: true },
    { id: 'dates', kind: 'dates', ev: 'sat', date: '10 dates on one poster', title: 'SATURDAY SOCIALS', hue: 255, what: 'Guests for 10 dates', tone: '' },
    { id: 'new', kind: 'new', words: 'Can you add our new night? Thank you!', name: 'Moonlight Social', date: 'Sat 16 Jan', title: 'MOONLIGHT SOCIAL', hue: 285, what: 'New event', tone: '' },
    { id: 'unsure', kind: 'unsure', name: 'Bachata Night', date: 'Thu 7 Jan', title: 'BACHATA NIGHT', hue: 160, what: 'Which event is it?', tone: 'amb' },
    { id: 'unread', kind: 'unread', words: 'Flyer for this weekend xx', name: 'Shared picture', date: 'Shared today', title: 'SHARED PICTURE', hue: 220, what: 'Could not read it: you choose', tone: 'amb' },
    { id: 'reading', kind: 'reading', name: 'New flyer', date: 'Shared just now', title: 'EXAMPLE', hue: 100, what: 'Reading, about a minute', tone: '' },
  ];
}

/** Cards made from the NEW screens: two pictures split apart, and a date flyer matched to the wrong event. */
export const SPLIT_ITEMS: Item[] = [
  { id: 'split-front', kind: 'unsure', name: 'Winter Ball', date: 'Shared today', title: 'WINTER BALL', hue: 260, what: 'Which event is it?', tone: 'amb' },
  { id: 'split-back', kind: 'unsure', name: 'Timetable', date: 'Shared today', title: 'TIMETABLE', hue: 260, what: 'Which event is it?', tone: 'amb' },
];
export const ADD_DATE_ITEM: Item = { id: 'adddate', kind: 'art', ev: 'hp', needDate: true, date: '', title: 'HARBOUR PARTY', hue: 190, what: 'Which event is it?', tone: 'amb' };

export type Draft = { t: Record<string, string>; k: Record<string, boolean> };
export type NwKind = 'two' | 'several' | 'words' | 'off' | 'adddate' | 'who' | 'monthly';
export type Done = { title: string; hue: number; msg: string };
export type InboxState = {
  screen: 'inbox' | 'card' | 'wa' | 'ig' | 'nw';
  id: string | null;
  nw: NwKind | null;
  picking: boolean;
  first: boolean;
  items: Item[];
  done: Done[];
  drafts: Record<string, Draft>;
  toast: string;
};

/** The state one case starts from. The case ids are the ones in cases.json. */
export function stateFor(id: string): InboxState {
  const s: InboxState = { screen: 'inbox', id: null, nw: null, picking: false, first: id === 'first', items: freshItems(), done: [], drafts: {}, toast: '' };
  if (id === 'wa' || id === 'ig') return { ...s, screen: id };
  if (id === 'sold') return { ...s, screen: 'card', id: 'cancel', items: s.items.map((x) => (x.id === 'cancel' ? { ...x, sold: 8 } : x)) };
  if (s.items.some((x) => x.id === id)) return { ...s, screen: 'card', id };
  if (['two', 'several', 'words', 'off', 'adddate', 'who', 'monthly'].includes(id)) return { ...s, screen: 'nw', nw: id as NwKind };
  return s;
}

/** People with a place on the date. */
export const HELD = 12;

export const VENUES = [
  { name: 'The Sample Hall', city: 'London' },
  { name: 'Example Dance Studio', city: 'London' },
  { name: 'Placeholder Social Club', city: 'Bristol' },
];

/** Dates that already carry their own picture: never replaced unless ticked. */
export const OWN_PICTURE_DATES = ['Fri 15 Jan', 'Fri 29 Jan'];

export type Change = { id: string; field: string; now: string; flyer: string; crop: [number, number]; mail?: boolean };
export const CHANGES: Change[] = [
  { id: 'time', field: 'Time', now: '7pm to 12am', flyer: '8pm to 1am', crop: [186, 34], mail: true },
  { id: 'venue', field: 'Venue', now: 'Example Dance Studio, London', flyer: 'The Sample Hall, London', crop: [238, 34], mail: true },
  { id: 'guest', field: 'People and guest', now: 'DJ Sample', flyer: 'DJ Sample, guest Alex Example', crop: [155, 34] },
  { id: 'price', field: 'Price', now: '\u00a310 on the door', flyer: '\u00a312 on the door', crop: [316, 34] },
  { id: 'name', field: 'Name', now: 'Sunday Social', flyer: 'Sunday Social: Winter Edition', crop: [104, 34] },
  { id: 'words', field: 'Description', now: 'Classes then social dancing.', flyer: 'Two classes, then social dancing until late.', crop: [276, 30] },
];

/** `gone` dates are left alone. `now` is the guest on the calendar today, '' for none. */
export type PosterDate = { d: string; fl: string; now?: string; gone?: string };
export const POSTER_DATES: PosterDate[] = [
  { d: 'Sat 26 Dec', fl: 'DJ Sample', gone: 'Date passed' },
  { d: 'Sat 2 Jan', now: '', fl: 'Sam Placeholder' },
  { d: 'Sat 9 Jan', now: 'DJ Sample', fl: 'DJ Sample' },
  { d: 'Sat 16 Jan', now: '', fl: 'DJ Sample' },
  { d: 'Sat 23 Jan', fl: 'Alex Example', gone: 'Cancelled' },
  { d: 'Sat 30 Jan', now: 'DJ Sample', fl: 'Sam Placeholder' },
  { d: 'Sat 6 Feb', now: '', fl: 'Alex Example' },
  { d: 'Sat 13 Feb', now: 'Alex Example', fl: 'DJ Sample' },
  { d: 'Sat 20 Feb', now: '', fl: 'Sam Placeholder' },
  { d: 'Sat 27 Feb', fl: 'Alex Example', gone: 'Not on the calendar' },
];

export const TODAY = '2026-12-30';
/** What was read from the new event flyer. */
export const NEW_EVENT = { date: '2027-01-16', start: '20:00', end: '01:00', venue: 'The Sample Hall', price: '\u00a312 on the door', words: 'Classes, then social dancing until late.' };
export const CROPS = { start: [186, 34], price: [316, 34] } as const;

export const SEVERAL = [
  { id: 'art', title: 'Friday Fusion, Fri 8 Jan', sub: 'New picture', tag: '' },
  { id: 'changed', title: 'Sunday Social, Sun 10 Jan', sub: 'New guest', tag: '' },
  { id: 'who', title: 'Winter Workshop, Sat 16 Jan', sub: 'Not on the calendar', tag: 'New event' },
];
export const ORGANISERS = [
  { name: 'Example Dance Co', city: 'London' },
  { name: 'Sample Socials', city: 'Bristol' },
];
export const MORE_ORGANISERS = [
  { name: 'Placeholder Events', city: 'Leeds' },
  { name: 'Made Up Movement', city: 'London' },
];
export const ORGANISER_PAGES = 56;
export const SAME_NAME_GUESTS = [
  { id: 'london', name: 'Alex Example', sub: 'London' },
  { id: 'bristol', name: 'Alex Example', sub: 'Bristol' },
];
