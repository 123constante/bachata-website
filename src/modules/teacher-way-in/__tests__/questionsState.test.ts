/** Every person shape met on prod (counted 2026-12-27) x which questions are asked and what is sent. */
import { describe, expect, it } from 'vitest';
import { nameDelta, pageFacts, parseTeachYears, planSteps, privateOptions, savedPrivate, styleOptions, teacherPatch, type OwnProfile } from '../questionsState';

const NEW: OwnProfile = { profile_id: 'p1', display_name: null, first_name: null, surname: null, based_city_id: null, dance_role: null, dance_started_year: null, avatar_url: null, looking_for_partner: false };
const LISTED = { ...NEW, display_name: 'Carlos Mendes', based_city_id: 'c1', avatar_url: 'a.jpg' };
const DANCER = { ...LISTED, first_name: 'Ana', dance_role: 'Follower', dance_started_year: 2019 };
const TEACH = ['years', 'styles', 'private'];

describe('which questions', () => {
  it.each<[string, OwnProfile, boolean, string[]]>([
    ['not listed, brand new', NEW, false, ['name', 'city', ...TEACH, 'lead', 'dyears', 'partner', 'face']],
    ['listed, city and photo known', LISTED, true, [...TEACH, 'lead', 'dyears', 'partner']],
    ['listed, no photo', { ...LISTED, avatar_url: null }, true, [...TEACH, 'lead', 'dyears', 'partner', 'face']],
    ['listed, no city and no photo', { ...LISTED, based_city_id: null, avatar_url: null }, true, ['city', ...TEACH, 'lead', 'dyears', 'partner', 'face']],
    ['finished dancer who said No', DANCER, false, ['name', ...TEACH]],
    ['finished dancer never asked about a partner', { ...DANCER, looking_for_partner: null }, true, [...TEACH, 'partner']],
    ['looking for a partner already', { ...LISTED, looking_for_partner: true }, true, [...TEACH, 'lead', 'dyears']],
  ])('%s', (_n, p, listed, want) => expect(planSteps(p, listed)).toEqual(want));
});

describe('the typed name', () => {
  it.each<[string, string, OwnProfile, object]>([
    ['new, two words', ' Ana  Diaz ', NEW, { first_name: 'Ana', surname: 'Diaz' }],
    ['new, one word', 'Ana', NEW, { first_name: 'Ana', surname: null }],
    ['unchanged sends nothing', 'Ana Diaz', { ...NEW, first_name: 'Ana', surname: 'Diaz' }, {}],
    ['shown name kept, first name was missing', 'Carlos Mendes', LISTED, { first_name: 'Carlos', surname: 'Mendes' }],
    ['a corrected typo', 'Carlos Mendes', { ...NEW, first_name: 'Calros', surname: 'Mendes' }, { first_name: 'Carlos', surname: 'Mendes' }],
    ['adds the surname', 'Ana Diaz', { ...NEW, first_name: 'Ana' }, { first_name: 'Ana', surname: 'Diaz' }],
    ['another name over a saved shown name', 'DJ Ana', { ...NEW, first_name: 'Ana', surname: 'Diaz', display_name: 'Ana D' }, { display_name: 'DJ Ana' }],
    ['empty sends nothing', '  ', NEW, {}],
  ])('%s', (_n, typed, p, want) => expect(nameDelta(typed, p)).toEqual(want));
});

describe('teacher answers', () => {
  const saved = { years_teaching: 7, teaching_styles: ['Salsa', 'Latin Commercial Heels'], offers_private: true, private_lesson_types: ['Couples', 'Choreography'] };
  it('untouched or the same = nothing sent, whatever is saved', () => {
    expect(teacherPatch({ years: null, styles: null, priv: null }, saved)).toEqual({});
    expect(teacherPatch({ years: '7', styles: ['Latin Commercial Heels', 'Salsa'], priv: savedPrivate(saved) }, saved)).toEqual({});
    expect(teacherPatch({ years: '', styles: null, priv: null }, saved)).toEqual({});
  });
  it('private lessons: the ticks as the editor stores them, nothing ticked = none', () => {
    expect(teacherPatch({ years: null, styles: null, priv: ['Yes, one person'] }, {})).toEqual({ offers_private: true, private_lesson_types: ['Solo'] });
    expect(teacherPatch({ years: null, styles: null, priv: [] }, saved)).toEqual({ offers_private: false, private_lesson_types: [] });
  });
  it('offered with no kind saved: nothing ticked and Continue means none', () => {
    expect(teacherPatch({ years: null, styles: null, priv: [] }, { offers_private: true, private_lesson_types: null })).toEqual({ offers_private: false, private_lesson_types: [] });
    expect(teacherPatch({ years: null, styles: null, priv: [] }, { offers_private: null })).toEqual({});
  });
  it('a saved word off the list stays on screen', () => {
    expect(styleOptions(saved)).toContain('Latin Commercial Heels');
    expect(privateOptions(saved)).toEqual(['Yes, one person', 'Yes, couples', 'Yes, small groups', 'Choreography']);
  });
  it('years: 0 to 80, empty is no answer', () => {
    expect(['', '0', ' 80 ', '81', '-1', '2.5', 'ten'].map(parseTeachYears)).toEqual([null, 0, 80, undefined, undefined, undefined, undefined]);
  });
  it('facts', () => {
    expect(pageFacts({ years_teaching: 1, teaching_styles: ['Salsa'] })).toEqual(['Teaching 1 year', 'Salsa']);
    expect(pageFacts({ years_teaching: null, teaching_styles: null })).toEqual([]);
  });
});
