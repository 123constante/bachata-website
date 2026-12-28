/** The words and THE one measure of the teacher and DJ area (look/words.ts), against the live field list. */
import { describe, expect, it } from 'vitest';
import { LIST_ITEM_MAX, LIST_MAX_ITEMS, ROLE_FIELDS } from '../../fieldRegistry';
import { ITEM_MAX, LIST_MAX, NEEDED_WORDS, SECTIONS, WORDS, gigWhen, isFilled, measure, moreDates, type Gig, type Role, type Section } from '../words';

const keys = (s: Section[]) => s.flatMap((x) => x.fields).map((f) => f.key);
const UNCOUNTED = ['bio', 'instagram', 'website', 'whatsapp', 'email'];
const PAGE = ['photo', 'city'];
/** Every counted detail of a form, answered. */
const full = (s: Section[]) => Object.fromEntries(keys(s).filter((k) => !UNCOUNTED.includes(k)).map((k) => [k, k === 'offers_private' ? false : 'x']));

const FORMS: [string, Section[], number, string[]][] = [
  ['teacher, lessons picker', SECTIONS.teacher.withPicker, 6, ['Your photo', 'Your city', 'Styles you teach', 'Years teaching', 'Role you dance when teaching', 'Private lessons']],
  ['teacher, old lesson boxes', SECTIONS.teacher.oldBoxes, 9, ['Your photo', 'Your city', 'Styles you teach', 'Years teaching', 'Role you dance when teaching', 'Private lessons', 'Kinds of private lesson', 'Where you teach privately', 'How far you travel']],
  ['dj, lessons picker', SECTIONS.dj.withPicker, 7, ['DJ name', 'Music you play', 'Your photo', 'Your city', 'SoundCloud', 'Mixcloud', 'Pricing']],
  ['dj, old lesson boxes', SECTIONS.dj.oldBoxes, 7, ['DJ name', 'Music you play', 'Your photo', 'Your city', 'SoundCloud', 'Mixcloud', 'Pricing']],
];

describe('measure', () => {
  it.each(FORMS)('%s: the three lines', (_n, form, total) => {
    expect(measure(form, {})).toMatchObject({ filled: 0, total, line: 'No details added yet', pageLive: false });
    expect(measure(form, { city: 'London' })).toMatchObject({ filled: 1, line: `1 of ${total} details added`, pageLive: false });
    expect(measure(form, full(form))).toMatchObject({ filled: total, line: `All ${total} details added`, next: null, pageLive: true, liveMissing: [] });
  });

  it.each(FORMS)('%s: asks for the page details, then the go-live ones, then the rest', (_n, form, _t, order) => {
    const labelToKey = new Map(form.flatMap((s) => s.fields).map((f) => [f.label, f.key]));
    const d: Record<string, unknown> = {};
    const asked: string[] = [];
    for (let next = measure(form, d).next; next; next = measure(form, d).next) {
      asked.push(next);
      d[labelToKey.get(next) as string] = 'x';
    }
    expect(asked).toEqual(order);
  });

  it.each(FORMS)('%s: bio, links and contact details are not counted', (_n, form) => {
    const d = Object.fromEntries(UNCOUNTED.map((k) => [k, 'x']));
    expect(measure(form, d)).toMatchObject({ filled: 0, line: 'No details added yet' });
  });

  it('names what go-live still needs', () => {
    expect(measure(SECTIONS.teacher.withPicker, {}).liveMissing).toEqual(['Styles you teach']);
    expect(measure(SECTIONS.dj.withPicker, { genres: ['Bachata'] }).liveMissing).toEqual(['DJ name']);
  });

  it('nothing to count does not break the line', () => {
    expect(measure([], {})).toMatchObject({ filled: 0, total: 0, next: null });
  });
});

describe('isFilled', () => {
  it.each<[string, unknown, boolean]>([
    ['null', null, false], ['undefined', undefined, false], ['empty text', '', false], ['blank text', '  ', false], ['text', 'x', true],
    ['empty list', [], false], ['list of blanks', [' '], false], ['list', ['Bachata'], true],
    ['zero', 0, true], ['number', 6, true], ['not a number', Number.NaN, false],
    ['no', false, true], ['yes', true, true], ['an object', {}, false],
  ])('%s', (_n, v, want) => expect(isFilled(v)).toBe(want));
});

describe('the form against the live field list', () => {
  it.each<Role>(['teacher', 'dj'])('%s: every saved detail is on the form with the old boxes, and no unknown one', (role) => {
    const known = ROLE_FIELDS[role].map((f) => f.key);
    const shown = keys(SECTIONS[role].oldBoxes).filter((k) => !UNCOUNTED.includes(k) && !PAGE.includes(k));
    expect([...shown].sort()).toEqual([...known].sort());
    expect(new Set(keys(SECTIONS[role].oldBoxes)).size).toBe(keys(SECTIONS[role].oldBoxes).length);
  });

  it('uses the live limits and the live go-live words', () => {
    expect([LIST_MAX, ITEM_MAX]).toEqual([LIST_MAX_ITEMS, LIST_ITEM_MAX]);
    expect(NEEDED_WORDS).toEqual({ page: 'Needed to show your page', live: 'Needed before your events can go live.' });
  });

  // get_public_dj_v1: a DJ page is open with an active role alone. A teacher page also needs a photo and a city.
  it.each<[Role, string | undefined]>([['teacher', 'page'], ['dj', undefined]])('%s: photo and city needed to show the page = %s', (role, needed) => {
    for (const form of [SECTIONS[role].withPicker, SECTIONS[role].oldBoxes]) {
      expect(form[0].fields.map((f) => [f.key, f.needed])).toEqual([['photo', needed], ['city', needed]]);
    }
  });

  it('the words the drawing shows for role details', () => {
    const f = (role: Role, key: string) => SECTIONS[role].oldBoxes.flatMap((s) => s.fields).find((x) => x.key === key);
    expect(f('teacher', 'teaching_styles')).toEqual({ key: 'teaching_styles', label: 'Styles you teach', kind: 'styles', needed: 'live' });
    expect(f('teacher', 'partner_role')).toEqual({ key: 'partner_role', label: 'Role you dance when teaching', kind: 'text', help: 'For example Leader, Follower or Both.', picks: ['Leader', 'Follower', 'Both'] });
    expect(f('dj', 'soundcloud')).toEqual({ key: 'soundcloud', label: 'SoundCloud', kind: 'text', placeholder: 'https://soundcloud.com/' });
    expect(f('dj', 'pricing')).toEqual({ key: 'pricing', label: 'Pricing', kind: 'longtext', help: 'Up to 280 characters. New lines are fine.', max: 280 });
  });
});

describe('words', () => {
  it('Teacher and DJ each have their own title and save words', () => {
    expect([WORDS.teacher.homeTitle, WORDS.teacher.save]).toEqual(['Your teaching', 'Save teacher details']);
    expect([WORDS.dj.homeTitle, WORDS.dj.save]).toEqual(['Your gigs', 'Save DJ details']);
    expect(WORDS.teacher.lead).toBe('The styles you teach are needed before your events can go live. Every other detail is optional.');
  });
  it('dates', () => {
    const g: Gig = { id: 'g', event: 'E', dow: 'Sun', day: '3', month: 'Jan', more: 0, hasPage: true };
    expect(gigWhen(g)).toBe('Sun 3 Jan');
    expect([-1, 0, 1, 4].map(moreDates)).toEqual(['', '', 'and 1 more date', 'and 4 more dates']);
  });
});
