// The words, the details form and THE one measure of the teacher and DJ area, moved from the frozen drawing
// (prototype/teacher-home/data.ts). Role details (label, help, what go-live needs, list limits) are read from
// fieldRegistry.ts, never typed twice. The style ticks are teachingStyles.ts.
import { LIST_ITEM_MAX, LIST_MAX_ITEMS, REQUIRED_HINT, ROLE_FIELDS, ROLE_REQUIRED_LEAD, isGoLiveField, type Role } from '../fieldRegistry';
import { completenessLine, type Draft } from '../roleModel';

export type { Role, Draft };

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
export const gigWhen = (g: Gig) => `${g.dow} ${g.day} ${g.month}`;
export const moreDates = (n: number) => (n <= 0 ? '' : n === 1 ? 'and 1 more date' : `and ${n} more dates`);

// ---- Words that change between Teacher and DJ (same look, DJ words) ----
export const WORDS: Record<Role, {
  homeTitle: string; one: string; many: string; listHead: string; tell: string; emptyHead: string; emptyDo: string;
  /** Said after emptyDo, only while the Share my page button is on the screen. */
  emptySend: string;
  detailsTitle: string; save: string; pageName: string; people: string; soonTitle: string; soonLine: string;
  doYou: string; doYouLine: string; lead: string; neededFirst: string;
}> = {
  teacher: {
    homeTitle: 'Your teaching', one: 'class coming up', many: 'classes coming up', listHead: 'Where you\u2019re on the line-up', tell: 'Tell my students',
    emptyHead: 'No line-ups yet', emptyDo: 'When an organiser adds you to a line-up, it shows here.',
    emptySend: 'Send your page to the organisers you work with, so they can add you.',
    detailsTitle: 'Teacher details', save: 'Save teacher details', pageName: 'teacher page', people: 'students',
    soonTitle: 'Your own classes', soonLine: 'Coming later: add a class you run yourself. For now, organisers add you to their line-ups.',
    doYou: 'Do you teach bachata?', doYouLine: 'Yes lets you add your teaching details next. Only the styles you teach are needed before your events can go live.',
    lead: ROLE_REQUIRED_LEAD.teacher, neededFirst: 'Add the styles you teach',
  },
  dj: {
    homeTitle: 'Your gigs', one: 'gig coming up', many: 'gigs coming up', listHead: 'Where you\u2019re on the line-up', tell: 'Tell my dancers',
    emptyHead: 'No line-ups yet', emptyDo: 'When an organiser adds you to a line-up, it shows here.',
    emptySend: 'Send your page to the organisers you play for, so they can add you.',
    detailsTitle: 'DJ details', save: 'Save DJ details', pageName: 'DJ page', people: 'dancers',
    soonTitle: 'Your own nights', soonLine: 'Coming later: add a night you play yourself. For now, organisers add you to their line-ups.',
    doYou: 'Do you DJ?', doYouLine: 'Yes lets you add your DJ details next. Only your DJ name and the music you play are needed before your events can go live.',
    lead: ROLE_REQUIRED_LEAD.dj, neededFirst: 'Add your DJ name and music',
  },
};

// ---- The details form: one form for the role details and the public page ----
type FieldKind = 'photo' | 'text' | 'longtext' | 'years' | 'styles' | 'list' | 'yesno' | 'whatsapp' | 'lessons';
export interface Field {
  key: string;
  label: string;
  kind: FieldKind;
  /** page = needed before the public page shows; live = needed before events can go live. */
  needed?: 'page' | 'area' | 'live';
  help?: string;
  placeholder?: string;
  /** Quick picks that write the same text as typing it. */
  picks?: string[];
  max?: number;
  /** Left out of the "N of M details added" count. */
  uncounted?: boolean;
}
export interface Section { title: string; fields: Field[] }

export const NEEDED_WORDS = { page: 'Needed to show your page', area: 'Needed for your DJ area', live: REQUIRED_HINT } as const;
export const LIST_MAX = LIST_MAX_ITEMS;
export const ITEM_MAX = LIST_ITEM_MAX;

/** A role detail as the form shows it: its facts from the registry, plus what only this screen adds. */
function detail(role: Role, key: string, shown: Pick<Field, 'kind'> & Partial<Field>): Field {
  const f = ROLE_FIELDS[role].find((x) => x.key === key);
  if (!f) throw new Error(`No ${role} detail called ${key}`);
  return {
    key,
    label: f.label,
    ...(f.help && shown.kind !== 'lessons' ? { help: f.help } : {}),
    ...(isGoLiveField(role, key) ? { needed: 'live' as const } : {}),
    ...shown,
  };
}

/** Photo and city are needed for both: the teacher page opens only with them; the DJ area asks for them (the DJ page itself stays public without). */
const findYou = (needed: 'page' | 'area'): Section => ({ title: 'So people find you', fields: [
  { key: 'photo', label: 'Your photo', kind: 'photo', needed },
  { key: 'city', label: 'Your city', kind: 'text', needed, placeholder: 'Start typing your city' },
] });
const REACH: Field[] = [
  { key: 'instagram', label: 'Instagram', kind: 'text', placeholder: '@yourname', uncounted: true },
  { key: 'website', label: 'Website', kind: 'text', placeholder: 'https://', uncounted: true },
  { key: 'whatsapp', label: 'WhatsApp', kind: 'whatsapp', uncounted: true },
  { key: 'email', label: 'Email', kind: 'text', placeholder: 'you@example.com', uncounted: true },
];

export const SECTIONS: Record<Role, { withPicker: Section[]; oldBoxes: Section[] }> = (() => {
  const teachTop: Section[] = [
    findYou('page'),
    { title: 'Styles you teach', fields: [detail('teacher', 'teaching_styles', { kind: 'styles' })] },
    { title: 'About your teaching', fields: [
      { key: 'bio', label: 'Short bio', kind: 'longtext', help: 'Up to 280 characters. New lines are fine.', max: 280, uncounted: true },
      detail('teacher', 'years_teaching', { kind: 'years' }),
      detail('teacher', 'partner_role', { kind: 'text', picks: ['Leader', 'Follower', 'Both'] }),
    ] },
    { title: 'How students reach you', fields: REACH },
  ];
  const djTop: Section[] = [
    findYou('area'),
    { title: 'Your DJ name and music', fields: [
      detail('dj', 'dj_name', { kind: 'text' }),
      detail('dj', 'genres', { kind: 'list', picks: ['Bachata', 'Kizomba', 'Salsa'] }),
    ] },
    { title: 'About you', fields: [{ key: 'bio', label: 'Short bio', kind: 'longtext', help: 'Up to 280 characters. New lines are fine.', max: 280, uncounted: true }] },
    { title: 'Links', fields: [
      ...REACH,
      detail('dj', 'soundcloud', { kind: 'text', label: 'SoundCloud', placeholder: 'https://soundcloud.com/' }),
      detail('dj', 'mixcloud', { kind: 'text', label: 'Mixcloud', placeholder: 'https://www.mixcloud.com/' }),
    ] },
    { title: 'Pricing', fields: [detail('dj', 'pricing', { kind: 'longtext', max: 280 })] },
  ];
  const lessonsLink: Section = { title: 'Private lessons', fields: [detail('teacher', 'offers_private', { kind: 'lessons' })] };
  const lessonsOld: Section = { title: 'Private lessons', fields: [
    detail('teacher', 'offers_private', { kind: 'yesno' }),
    detail('teacher', 'private_lesson_types', { kind: 'list' }),
    detail('teacher', 'private_lesson_locations', { kind: 'list' }),
    detail('teacher', 'private_travel_distance', { kind: 'text' }),
  ] };
  return { teacher: { withPicker: [...teachTop, lessonsLink], oldBoxes: [...teachTop, lessonsOld] }, dj: { withPicker: djTop, oldBoxes: djTop } };
})();

/** Does this detail hold an answer? No is an answer; blank text, an empty list and nothing are not. */
export function isFilled(v: unknown): boolean {
  if (Array.isArray(v)) return v.some((x) => typeof x === 'string' && x.trim() !== '');
  if (typeof v === 'string') return v.trim() !== '';
  return typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v));
}

export interface Measure { filled: number; total: number; next: string | null; line: string; pageLive: boolean; liveMissing: string[] }

/** THE one measure: how many of the counted details hold an answer, and the next one to add. */
export function measure(sections: readonly Section[], d: Readonly<Record<string, unknown>>): Measure {
  const counted = sections.flatMap((s) => s.fields).filter((f) => !f.uncounted);
  const missing = counted.filter((f) => !isFilled(d[f.key]));
  const order = [...missing.filter((f) => f.needed === 'page' || f.needed === 'area'), ...missing.filter((f) => f.needed === 'live'), ...missing.filter((f) => !f.needed)];
  const total = counted.length;
  const filled = total - missing.length;
  return {
    filled,
    total,
    line: completenessLine({ filled, total, percent: total ? Math.round((filled / total) * 100) : 0 }),
    next: order[0]?.label ?? null,
    pageLive: isFilled(d.photo) && isFilled(d.city),
    liveMissing: missing.filter((f) => f.needed === 'live').map((f) => f.label),
  };
}
