// Made-up data and the words for the teacher area drawing. Nothing here is read from the app's
// database. The screen files only show what they are given; this file is what the app replaces
// with real reads when the screens move in.
export type Role = 'dancer' | 'teacher' | 'dj' | 'organiser';
export type TeachRole = 'teacher' | 'dj';

/** One area of the account: who it is for and what lives there. The same words on the button, the sheet and Your areas. */
export const AREAS: Record<Role, { word: string; area: string; forWho: string; what: string; add: string; benefit: string }> = {
  dancer: { word: 'Dancer', area: 'Dancer area', forWho: 'For when you go out dancing', what: 'Your tickets, nights out and dancer profile', add: 'Finish your dancer profile', benefit: 'Tickets and nights out' },
  teacher: { word: 'Teacher', area: 'Teacher area', forWho: 'For when you teach', what: 'Your classes, line-ups and teacher page', add: 'I teach', benefit: 'Get booked for classes' },
  dj: { word: 'DJ', area: 'DJ area', forWho: 'For when you play music', what: 'Your gigs, line-ups and DJ page', add: 'I DJ', benefit: 'Get booked for nights' },
  organiser: { word: 'Organiser', area: 'Organiser area', forWho: 'For when you run events', what: 'Your events, tickets and sales', add: 'I run events', benefit: 'Sell tickets online' },
};

export interface AreaRow {
  role: Role;
  /** The name shown in that area (an organiser shows its own name). */
  name: string;
  photo?: string;
  /** added = the person has this area; none = not added; no = they said no before. */
  have: 'added' | 'none' | 'no';
  /** Answers left in that area's profile; 0 = complete; null = still loading (no tag yet). */
  left: number | null;
}

/** One line-up row: one event, its next date, and how many more dates follow. */
export interface Gig {
  id: string;
  event: string;
  dow: string;
  day: string;
  month: string;
  session?: string;
  more: number;
  /** false = the event has no public page yet: nothing to open or share. */
  hasPage: boolean;
}

const EVENTS = ['Sensual Sundays', 'Bachata Brixton', 'Fuego Nights', 'La Clave Social', 'Camden Bachata Lab', 'Dominican Roots Night', 'Soho Sensual', 'Hackney Bachata Club', 'Bachata by the River', 'Midweek Sensual', 'Peckham Social', 'Shoreditch Bachata', 'Sunset Bachata', 'North London Social'];
const SESSIONS = ['Beginners class', 'Improvers class', 'Sensual workshop', 'Footwork drills', undefined, 'Ladies styling'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** n events whose dates add up to `dates` (prod: 19 teachers have more than 10 dates, the most is 105). */
export function makeGigs(n: number, dates: number, role: TeachRole = 'teacher'): Gig[] {
  const base = Math.floor(dates / Math.max(n, 1));
  let spare = dates - base * n;
  return Array.from({ length: n }, (_, i) => {
    const count = base + (spare-- > 0 ? 1 : 0);
    // real calendar dates from Sunday 3 January 2027, so the weekday always matches the date
    const at = new Date(Date.UTC(2027, 0, 3 + i * 2));
    return {
      id: `g${i}`,
      event: EVENTS[i % EVENTS.length],
      dow: DOW[at.getUTCDay()],
      day: String(at.getUTCDate()),
      month: MON[at.getUTCMonth()],
      session: role === 'dj' ? (i % 2 ? 'Main room' : undefined) : SESSIONS[i % SESSIONS.length],
      more: count - 1,
      hasPage: i % 7 !== 4,
    };
  });
}
export const gigWhen = (g: Gig) => `${g.dow} ${g.day} ${g.month}`;
export const moreDates = (n: number) => (n <= 0 ? '' : n === 1 ? 'and 1 more date' : `and ${n} more dates`);

/** The text a share sends: the same three lines as today (event, date, link). */
export const shareText = (g: Gig) => `${g.event}\n${gigWhen(g)}\nhttps://bachatacalendar.example/event/${g.event.toLowerCase().replace(/[^a-z]+/g, '-')}`;
export const pageShareText = (name: string, role: TeachRole) => `${name}, bachata ${role === 'dj' ? 'DJ' : 'teacher'}\nhttps://bachatacalendar.example/${role === 'dj' ? 'djs' : 'teachers'}/${name.toLowerCase().replace(/[^a-z]+/g, '-')}`;

// ---- Words that change between Teacher and DJ (D1: same look, DJ words) ----
export const WORDS: Record<TeachRole, {
  homeTitle: string; one: string; many: string; listHead: string; tell: string; emptyHead: string; emptyDo: string;
  detailsTitle: string; save: string; pageName: string; people: string; soonTitle: string; soonLine: string;
  doYou: string; doYouLine: string; lead: string; neededFirst: string;
}> = {
  teacher: {
    homeTitle: 'Your teaching', one: 'class coming up', many: 'classes coming up', listHead: 'Where you\u2019re on the line-up', tell: 'Tell my students',
    emptyHead: 'No line-ups yet', emptyDo: 'When an organiser adds you to a line-up, it shows here. Send your page to the organisers you work with, so they can add you.',
    detailsTitle: 'Teacher details', save: 'Save teacher details', pageName: 'teacher page', people: 'students',
    soonTitle: 'Your own classes', soonLine: 'Coming later: add a class you run yourself. For now, organisers add you to their line-ups.',
    doYou: 'Do you teach bachata?', doYouLine: 'Yes lets you add your teaching details next. Only the styles you teach are needed before your events can go live.',
    lead: 'The styles you teach are needed before your events can go live. Every other detail is optional.', neededFirst: 'Add the styles you teach',
  },
  dj: {
    homeTitle: 'Your gigs', one: 'gig coming up', many: 'gigs coming up', listHead: 'Where you\u2019re on the line-up', tell: 'Tell my dancers',
    emptyHead: 'No line-ups yet', emptyDo: 'When an organiser adds you to a line-up, it shows here. Send your page to the organisers you play for, so they can add you.',
    detailsTitle: 'DJ details', save: 'Save DJ details', pageName: 'DJ page', people: 'dancers',
    soonTitle: 'Your own nights', soonLine: 'Coming later: add a night you play yourself. For now, organisers add you to their line-ups.',
    doYou: 'Do you DJ?', doYouLine: 'Yes lets you add your DJ details next. Only your DJ name and the music you play are needed before your events can go live.',
    lead: 'Your DJ name and the music you play are needed before your events can go live. Every other detail is optional.', neededFirst: 'Add your DJ name and music',
  },
};

// ---- The details form: one form for the role details and the public page (D3) ----
export type FieldKind = 'photo' | 'text' | 'longtext' | 'years' | 'styles' | 'list' | 'yesno' | 'whatsapp' | 'lessons';
export interface Field {
  key: string;
  label: string;
  kind: FieldKind;
  /** page = needed before the public page shows; live = needed before events can go live. */
  needed?: 'page' | 'live';
  help?: string;
  placeholder?: string;
  /** Quick picks that write the same text as typing it. */
  picks?: string[];
  max?: number;
  /** Left out of the "N of M details added" count. */
  uncounted?: boolean;
}
export interface Section { title: string; fields: Field[] }
export type Draft = Record<string, string | string[] | boolean | null>;

export const NEEDED_WORDS = { page: 'Needed to show your page', live: 'Needed before your events can go live.' } as const;

const FIND_YOU: Section = { title: 'So people find you', fields: [
  { key: 'photo', label: 'Your photo', kind: 'photo', needed: 'page' },
  { key: 'city', label: 'Your city', kind: 'text', needed: 'page', placeholder: 'Start typing your city' },
] };
const REACH: Field[] = [
  { key: 'instagram', label: 'Instagram', kind: 'text', placeholder: '@yourname', uncounted: true },
  { key: 'website', label: 'Website', kind: 'text', placeholder: 'https://', uncounted: true },
  { key: 'whatsapp', label: 'WhatsApp', kind: 'whatsapp', uncounted: true },
  { key: 'email', label: 'Email', kind: 'text', placeholder: 'you@example.com', uncounted: true },
];

export const SECTIONS: Record<TeachRole, { withPicker: Section[]; oldBoxes: Section[] }> = (() => {
  const teachTop: Section[] = [
    FIND_YOU,
    { title: 'Styles you teach', fields: [{ key: 'teaching_styles', label: 'Styles you teach', kind: 'styles', needed: 'live' }] },
    { title: 'About your teaching', fields: [
      { key: 'bio', label: 'Short bio', kind: 'longtext', help: 'Up to 280 characters. New lines are fine.', max: 280, uncounted: true },
      { key: 'years_teaching', label: 'Years teaching', kind: 'years', help: 'A whole number from 0 to 80.' },
      { key: 'partner_role', label: 'Role you dance when teaching', kind: 'text', help: 'For example Leader, Follower or Both.', picks: ['Leader', 'Follower', 'Both'] },
    ] },
    { title: 'How students reach you', fields: REACH },
  ];
  const djTop: Section[] = [
    FIND_YOU,
    { title: 'Your DJ name and music', fields: [
      { key: 'dj_name', label: 'DJ name', kind: 'text', needed: 'live' },
      { key: 'genres', label: 'Music you play', kind: 'list', needed: 'live', help: 'For example Bachata, Kizomba or Salsa.', picks: ['Bachata', 'Kizomba', 'Salsa'] },
    ] },
    { title: 'About you', fields: [{ key: 'bio', label: 'Short bio', kind: 'longtext', help: 'Up to 280 characters. New lines are fine.', max: 280, uncounted: true }] },
    { title: 'Links', fields: [
      ...REACH,
      { key: 'soundcloud', label: 'SoundCloud', kind: 'text', placeholder: 'https://soundcloud.com/' },
      { key: 'mixcloud', label: 'Mixcloud', kind: 'text', placeholder: 'https://www.mixcloud.com/' },
    ] },
    { title: 'Pricing', fields: [{ key: 'pricing', label: 'Pricing', kind: 'longtext', help: 'Up to 280 characters. New lines are fine.', max: 280 }] },
  ];
  const lessonsLink: Section = { title: 'Private lessons', fields: [{ key: 'offers_private', label: 'Private lessons', kind: 'lessons' }] };
  const lessonsOld: Section = { title: 'Private lessons', fields: [
    { key: 'offers_private', label: 'Private lessons', kind: 'yesno' },
    { key: 'private_lesson_types', label: 'Kinds of private lesson', kind: 'list', help: 'For example Couples, Solo or Wedding dance.' },
    { key: 'private_lesson_locations', label: 'Where you teach privately', kind: 'list', help: 'Areas or studios, one at a time.' },
    { key: 'private_travel_distance', label: 'How far you travel', kind: 'text', help: 'For example Up to 10 miles.' },
  ] };
  return { teacher: { withPicker: [...teachTop, lessonsLink], oldBoxes: [...teachTop, lessonsOld] }, dj: { withPicker: djTop, oldBoxes: djTop } };
})();

export const isFilled = (v: Draft[string] | undefined) => (Array.isArray(v) ? v.length > 0 : typeof v === 'boolean' ? true : typeof v === 'string' ? v.trim() !== '' : false);

/** THE one measure (D6): how many of the counted details hold an answer, and the next one to add. */
export function measure(sections: Section[], d: Draft): { filled: number; total: number; next: string | null; line: string; pageLive: boolean; liveMissing: string[] } {
  const counted = sections.flatMap((s) => s.fields).filter((f) => !f.uncounted);
  const missing = counted.filter((f) => !isFilled(d[f.key]));
  const order = [...missing.filter((f) => f.needed === 'page'), ...missing.filter((f) => f.needed === 'live'), ...missing.filter((f) => !f.needed)];
  const filled = counted.length - missing.length;
  const line = filled === 0 ? 'No details added yet' : filled === counted.length ? `All ${counted.length} details added` : `${filled} of ${counted.length} details added`;
  return {
    filled, total: counted.length, line,
    next: order[0] ? order[0].label : null,
    pageLive: isFilled(d.photo) && isFilled(d.city),
    liveMissing: missing.filter((f) => f.needed === 'live').map((f) => f.label),
  };
}

/** The fixed style ticks, as the app's list has them today. */
export const STYLE_GROUPS: { name: string; options: string[] }[] = [
  { name: 'Bachata', options: ['Bachata sensual', 'Dominican bachata (Traditional)', 'Moderna', 'Fusion', 'Urban', 'BachaZouk', 'Influence', 'ConRi', 'Bachatango'] },
  { name: 'Salsa', options: ['Salsa', 'Cuban salsa'] },
  { name: 'Other dances', options: ['Kizomba', 'Zouk'] },
  { name: 'Class skills', options: ['Footwork', 'Musicality', 'Body movement', 'Ladies styling', 'Men styling'] },
];
export const LIST_MAX = 20;
export const ITEM_MAX = 80;

const EMPTY: Draft = { photo: null, city: '', teaching_styles: [], bio: '', years_teaching: '', partner_role: '', instagram: '', website: '', whatsapp: '', whatsapp_choice: 'ask', email: '', offers_private: null, private_lesson_types: [], private_lesson_locations: [], private_travel_distance: '', dj_name: '', genres: [], soundcloud: '', mixcloud: '', pricing: '' };
const FULL: Draft = { ...EMPTY, photo: 'yes', city: 'London', teaching_styles: ['Bachata sensual', 'Dominican bachata (Traditional)', 'Musicality'], bio: 'I teach sensual bachata for beginners and improvers. Calm classes, clear steps.', years_teaching: '6', partner_role: 'Leader', instagram: '@carlos.bachata', website: '', whatsapp: '07700 900123', whatsapp_choice: 'use', email: '', offers_private: true, private_lesson_types: ['Couples', 'Solo'], private_lesson_locations: ['Brixton studio'], private_travel_distance: 'Up to 10 miles', dj_name: 'DJ Carlito', genres: ['Bachata', 'Kizomba'], soundcloud: 'https://soundcloud.com/djcarlito', mixcloud: '', pricing: 'From \u00a3150 a night in London.' };

export const DRAFTS: Record<string, Draft> = {
  none: EMPTY,
  /** A new teacher whose dancer profile already has styles: ticked for them, not saved yet. */
  fromDancer: { ...EMPTY, photo: 'yes', city: 'London', teaching_styles: ['Bachata sensual', 'Moderna'] },
  one: { ...EMPTY, photo: 'yes', city: 'London', teaching_styles: ['Bachata sensual'], genres: ['Bachata'], dj_name: 'DJ Carlito' },
  hidden: { ...FULL, photo: null, city: '', years_teaching: '', partner_role: '' },
  most: { ...FULL, partner_role: '', private_travel_distance: '', mixcloud: '' },
  full: { ...FULL, mixcloud: 'https://www.mixcloud.com/djcarlito' },
  twenty: { ...FULL, teaching_styles: [...STYLE_GROUPS.flatMap((g) => g.options), 'Lambazouk', 'Tango'], genres: Array.from({ length: 20 }, (_, i) => ['Bachata', 'Kizomba', 'Salsa', 'Zouk', 'Reggaeton', 'Merengue', 'Cha cha', 'Afrobeats', 'Semba', 'Tarraxo'][i % 10] + (i > 9 ? ' remixes' : '')) },
};

export const LESSON_SUMMARY = ['One-to-one, Couples', 'My studio', 'From \u00a340'];

export const ME = { first: 'Carlos', name: 'Carlos Mendes' };

/** The account's areas for each drawn situation. */
/** How many counted details are still empty: the number every screen shows for an area (D6). */
export const leftOf = (m: { filled: number; total: number }) => m.total - m.filled;

/** THE one status of an area, used by the Switch sheet and Your areas. "Complete" only when the home says all added. */
export function areaStatus(r: AreaRow): { tone: 'ok' | 'warn' | null; words: string } | null {
  if (r.have === 'no') return { tone: null, words: 'You said no' };
  if (r.have === 'none') return { tone: null, words: 'Not added' };
  if (r.left === null) return null;
  if (r.left === 0) return { tone: 'ok', words: 'Complete' };
  return { tone: 'warn', words: r.left === 1 ? '1 thing left' : `${r.left} things left` };
}

/** `left` comes from measure() on that area's saved details, never typed by hand. The dancer area is the fixed picture (2 left). */
export function areasFor(kind: 'dancerOnly' | 'teacher' | 'all4' | 'saidNo', photo: string, left: { teacher: number; dj: number }): AreaRow[] {
  const dancer: AreaRow = { role: 'dancer', name: ME.name, photo, have: 'added', left: 2 };
  const none = (role: Role): AreaRow => ({ role, name: ME.name, have: 'none', left: null });
  if (kind === 'dancerOnly') return [dancer, none('organiser'), none('teacher'), none('dj')];
  if (kind === 'saidNo') return [dancer, none('organiser'), { ...none('teacher'), have: 'no' }, { ...none('dj'), have: 'no' }];
  const teacher: AreaRow = { role: 'teacher', name: ME.name, photo, have: 'added', left: left.teacher };
  if (kind === 'teacher') return [dancer, none('organiser'), teacher, none('dj')];
  return [dancer, { role: 'organiser', name: 'Sensual Sundays London', have: 'added', left: 0 }, teacher, { role: 'dj', name: 'DJ Carlito', photo, have: 'added', left: left.dj }];
}

export const ERROR_FALLBACK = 'This did not save. Check your connection, then try again. Nothing you typed is lost.';
