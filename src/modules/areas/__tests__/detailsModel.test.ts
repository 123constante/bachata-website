/** The details form's pure rules on the shapes production really holds: null, empty, full lists, long bios, all three WhatsApp states. */
import { describe, expect, it } from 'vitest';
import {
  BIO_MAX, bioError, dancerFormKeys, dancerPatch, detailsSections, dropSaved, firstBad, heldDraft, labelsOf, lessonsLines, rolePatch,
} from '../shared/detailsModel';
import { ROLE_FIELDS, type Role } from '../shared/fieldRegistry';
import type { Details } from '../shared/roleModel';
import { validatePatch } from '../shared/roleModel';
import { toFinishPerson, type FinishPerson } from '../teacher/finish/finishModel';

const NUMBER = '+44 7700 900123';
const FULL_PERSON = { avatar_url: 'https://x.example/a.jpg', based_city_id: 'c1', bio: 'I teach.', instagram: 'ana', website_url: 'https://ana.example', whatsapp: NUMBER, show_whatsapp_publicly: true, hide_surname_publicly: true };
const TWENTY = Array.from({ length: 20 }, (_, i) => `Style number ${i + 1}`);
const EIGHTY = 'x'.repeat(80);

const PEOPLE: [string, Record<string, unknown>][] = [
  ['nothing stored', { avatar_url: null, based_city_id: null, bio: null, instagram: null, website_url: null, whatsapp: null, show_whatsapp_publicly: false, hide_surname_publicly: false }],
  ['empty text stored', { avatar_url: '', based_city_id: '', bio: '', instagram: '', website_url: '', whatsapp: '', show_whatsapp_publicly: false, hide_surname_publicly: false }],
  ['keys missing', {}],
  ['photo, no city', { ...FULL_PERSON, based_city_id: null }],
  ['page live, number public', FULL_PERSON],
  ['number hidden', { ...FULL_PERSON, show_whatsapp_publicly: false }],
  ['shown but no number', { ...FULL_PERSON, whatsapp: null }],
  ['long old bio with new lines', { ...FULL_PERSON, bio: `${'word '.repeat(150)}\nlast line` }],
  ['spaces round the values', { ...FULL_PERSON, bio: '  I teach. ', instagram: ' ana ', website_url: ' https://ana.example ' }],
];
const DETAILS: Record<Role, [string, Details][]> = {
  teacher: [
    ['nothing', {}],
    ['nulls', Object.fromEntries(ROLE_FIELDS.teacher.map((f) => [f.key, null]))],
    ['empty lists', { teaching_styles: [], private_lesson_types: [], private_lesson_locations: [], years_teaching: null }],
    ['lists at 20', { teaching_styles: TWENTY, private_lesson_types: TWENTY, private_lesson_locations: TWENTY, years_teaching: 0, offers_private: true }],
    ['80 character items', { teaching_styles: [EIGHTY], years_teaching: 80, offers_private: false, partner_role: 'Leader' }],
    ['old style names', { teaching_styles: ['Traditional', 'Sensual'], years_teaching: 6 }],
  ],
  dj: [
    ['nothing', {}],
    ['nulls', Object.fromEntries(ROLE_FIELDS.dj.map((f) => [f.key, null]))],
    ['full', { dj_name: 'DJ Luna', genres: TWENTY, soundcloud: 'https://soundcloud.com/luna', mixcloud: 'https://www.mixcloud.com/luna', pricing: 'From 100\nper night' }],
    ['80 character items', { dj_name: EIGHTY, genres: [EIGHTY] }],
  ],
};
const ROWS = (['teacher', 'dj'] as const).flatMap((role) =>
  DETAILS[role].flatMap(([dn, d]) => PEOPLE.map(([pn, p]) => [`${role}: ${dn}; ${pn}`, role, d, toFinishPerson(p)] as const)));

describe('every stored shape', () => {
  it.each(ROWS)('%s: untouched sends nothing, and typing a value back again sends nothing', (_n, role, d, p) => {
    const held = heldDraft(role, d, p);
    expect(dancerPatch({}, held, p, role)).toEqual({});
    expect(dancerPatch({ ...held }, held, p, role)).toEqual({});
    expect(rolePatch(role, d, held, {})).toEqual({});
    expect(rolePatch(role, d, held, { teaching_styles: '  ', genres: '' })).toEqual({});
  });
  it.each(ROWS)('%s: one new bio sends the bio and nothing else', (_n, role, d, p) => {
    const patch = dancerPatch({ bio: 'New words' }, heldDraft(role, d, p), p, role);
    expect(patch).toEqual({ bio: 'New words' });
    expect(bioError(patch, p)).toBeNull();
  });
});

const none = toFinishPerson({});
const person = (over: Record<string, unknown>): FinishPerson => toFinishPerson({ ...FULL_PERSON, ...over });
const send = (edits: Parameters<typeof dancerPatch>[0], p: FinishPerson) => dancerPatch(edits, heldDraft('teacher', {}, p), p, 'teacher');

describe('WhatsApp: one box, what is in it shows on the page', () => {
  const hidden = person({ show_whatsapp_publicly: false });
  const shown = person({});
  const missing = person({ whatsapp: null, show_whatsapp_publicly: false });
  const both = (whatsapp: string) => ({ whatsapp, show_whatsapp_publicly: true });
  it.each<[string, Parameters<typeof dancerPatch>[0], FinishPerson, Record<string, unknown>]>([
    ['hidden, a new number: stays off the DJ page', { whatsapp: '+44 7700 900999' }, hidden, { whatsapp: '+44 7700 900999' }],
    ['dots go to the server as spaces', { whatsapp: '+44.7700.900999' }, shown, { whatsapp: '+44 7700 900999' }],
    ['"(+44)" goes as "+44"', { whatsapp: '(+44) 7700 900999' }, shown, { whatsapp: '+44 7700 900999' }],
    ['no-break spaces and long dashes go plain', { whatsapp: '+44\u00a07700\u2013900999' }, shown, { whatsapp: '+44 7700-900999' }],
    ['public, a new number', { whatsapp: '+44 7700 900999' }, shown, { whatsapp: '+44 7700 900999' }],
    ['public, box emptied: removed', { whatsapp: '' }, shown, { whatsapp: null, show_whatsapp_publicly: false }],
    ['hidden, box emptied: removed', { whatsapp: '' }, hidden, { whatsapp: null }],
    ['missing, typed', { whatsapp: '+44 7700 900999' }, missing, both('+44 7700 900999')],
    ['missing, only spaces typed', { whatsapp: '  ' }, missing, {}],
    ['a UK mobile typed the home way gets its country code', { whatsapp: '07700 900124' }, missing, both('+447700900124')],
    ['the same with dashes and brackets', { whatsapp: '(07700) 900-124' }, missing, both('+447700900124')],
    ['one digit short: as typed', { whatsapp: '07700 90012' }, missing, both('07700 90012')],
    ['a UK landline: as typed', { whatsapp: '020 7946 0000' }, missing, both('020 7946 0000')],
    ['the stored number typed the home way is no change', { whatsapp: '07700 900123' }, shown, {}],
    ['stored but hidden, typed again the home way: nothing changes', { whatsapp: '07700900123' }, hidden, {}],
  ])('%s', (_n, edits, p, want) => expect(send(edits, p)).toEqual(want));
  it('typing a number on the DJ form shows a hidden one there', () => {
    expect(dancerPatch({ whatsapp: '07700 900123' }, heldDraft('dj', {}, person({ show_whatsapp_publicly: false })), person({ show_whatsapp_publicly: false }), 'dj')).toEqual({ show_whatsapp_publicly: true });
  });
  it('a DJ box holds only a number the DJ page shows, and left blank it removes nothing', () => {
    expect(heldDraft('dj', {}, shown).whatsapp).toBe(NUMBER);
    expect(heldDraft('dj', {}, hidden).whatsapp).toBe('');
    expect(dancerPatch({ whatsapp: ' ' }, heldDraft('dj', {}, hidden), hidden, 'dj')).toEqual({});
  });
});

describe('the other dancer details', () => {
  it('a bio, a link and Instagram can be emptied; the surname choice goes both ways', () => {
    expect(send({ bio: '', instagram: ' ', website: '' }, person({}))).toEqual({ bio: null, instagram: null, website_url: null });
    expect(send({ hide_surname: false }, person({}))).toEqual({ hide_surname_publicly: false });
    expect(send({ hide_surname: true }, none)).toEqual({ hide_surname_publicly: true });
  });
  it('photo and city: a new one is sent, an emptied one never', () => {
    expect(send({ photo: 'https://x.example/b.jpg', city: 'c2' }, person({}))).toEqual({ avatar_url: 'https://x.example/b.jpg', based_city_id: 'c2' });
    expect(send({ photo: '', city: '' }, person({}))).toEqual({});
  });
  it('a sent patch names the form details it covers', () => {
    expect(dancerFormKeys({ avatar_url: 'x', show_whatsapp_publicly: true })).toEqual(['photo', 'whatsapp']);
  });
});

describe('the bio limit', () => {
  const long = (n: number) => 'b'.repeat(n);
  it.each<[string, string, string | null, string | null]>([
    ['at the limit', long(BIO_MAX), null, null],
    ['one over', long(BIO_MAX + 1), null, 'Your bio is 281 characters. Shorten it to 280 or fewer.'],
    ['emoji count as one each', '\u{1F3B5}'.repeat(BIO_MAX), null, null],
    ['an old 600 may stay 600', long(600), long(600), null],
    ['an old 600 may not grow', long(601), long(600), 'Your bio is 601 characters. Shorten it to 600 or fewer.'],
  ])('%s', (_n, bio, stored, want) => expect(bioError({ bio }, person({ bio: stored }))).toBe(want));
  it('emptied or not sent is never too long', () => {
    expect(bioError({ bio: null }, none)).toBeNull();
    expect(bioError({}, none)).toBeNull();
  });
});

describe('text typed in a list box and not added', () => {
  it('counts as added', () => {
    const d = { teaching_styles: ['Zouk'] };
    expect(rolePatch('teacher', d, heldDraft('teacher', d, none), { teaching_styles: 'Urban' })).toEqual({ teaching_styles: ['Zouk', 'Urban'] });
  });
  it('a 21st item or an 81st character is refused, never cut', () => {
    const over = rolePatch('dj', { genres: TWENTY }, heldDraft('dj', { genres: TWENTY }, none), { genres: 'One more' });
    expect(validatePatch('dj', over).genres).toBeTruthy();
    const wide = rolePatch('dj', { genres: [] }, heldDraft('dj', { genres: [] }, none), { genres: `${EIGHTY}x` });
    expect(validatePatch('dj', wide).genres).toBeTruthy();
  });
});

describe('after one store took its part', () => {
  it('drops what was saved, keeps the rest and anything typed again meanwhile', () => {
    const sent = { bio: 'one', years_teaching: '7' };
    expect(dropSaved({ bio: 'one', years_teaching: '7' }, sent, ['bio'])).toEqual({ years_teaching: '7' });
    expect(dropSaved({ bio: 'two', years_teaching: '7' }, sent, ['bio'])).toEqual({ bio: 'two', years_teaching: '7' });
  });
});

describe('the sections', () => {
  const keys = (role: Role, picker: boolean, email: string | null) => detailsSections(role, picker, email).flatMap((s) => s.fields.map((f) => f.key));
  it.each([['teacher', false], ['teacher', true], ['dj', false]] as const)('%s, lessons link %s: every detail once, the surname choice, the email only when there is one', (role, picker) => {
    const with_ = keys(role, picker, 'me@x.example');
    expect(new Set(with_).size).toBe(with_.length);
    expect(with_).toContain('hide_surname');
    expect(with_).toContain('email');
    expect(keys(role, picker, null)).toEqual(with_.filter((k) => k !== 'email'));
    const lessonBoxes = ['private_lesson_types', 'private_lesson_locations', 'private_travel_distance'];
    for (const f of ROLE_FIELDS[role]) expect(with_.includes(f.key)).toBe(!(picker && lessonBoxes.includes(f.key)));
  });
  it('names details, and the first wrong one, in the order on screen', () => {
    const s = detailsSections('teacher', false, null);
    expect(labelsOf(s, ['years_teaching', 'bio', 'whatsapp_choice'])).toBe('Short bio, Years teaching');
    expect(firstBad(s, { years_teaching: 'x', bio: 'y' })).toBe('bio');
    expect(firstBad(s, {})).toBeNull();
  });
});

describe('the private lessons row', () => {
  it.each<[string, Details, string[] | null]>([
    ['not asked', { offers_private: null }, []],
    ['said no', { offers_private: false, private_lesson_types: ['Solo'] }, null],
    ['yes, nothing more', { offers_private: true }, ['You give private lessons.', 'Ask for price']],
    ['yes, all', { offers_private: true, private_lesson_types: ['Solo', 'Couple'], private_lesson_locations: ['Online'], from_price_gbp: 60 }, ['Solo, Couple', 'Online', 'From \u00A360']],
  ])('%s', (_n, d, want) => expect(lessonsLines(d)).toEqual(want));
});
