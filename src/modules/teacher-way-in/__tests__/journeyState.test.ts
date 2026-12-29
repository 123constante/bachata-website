/** The teacher + dancer journey without a screen: order, counters, what opens what, and what each answer saves. */
import { describe, expect, it } from 'vitest';
import { NO_EMAIL, ORDER, PRICE_PROBLEM, areaProblem, counterOf, further, inNewOrder, lessonFields, lessonPatch, planJourney, reach, savedContacts, sequence, stepsFor, stylesPatch } from '../journeyState';
import { typedOnly, type JourneyAnswers } from '../draft';

const ALL = ['photo', 'first_name', 'city', 'dance_role', 'nationality', 'start_year', 'partner', 'whatsapp', 'teaching_styles'];
const NINE = ['name', 'city', 'lead', 'face', 'nation', 'dyears', 'partner', 'wa', 'styles'];
const yes = { answer: 'yes' as const, kinds: [], role: null, years: null, details: '' };

describe('which questions, in which order', () => {
  it('the nine compulsory ones first, then the extras', () => {
    expect(planJourney(ALL, { details: {}, whatsapp: null }, true)).toEqual([...NINE, 'years', 'private']);
  });
  it('only what the server lists; a key we do not know is left out', () => {
    expect(stepsFor(['whatsapp', 'city', 'something_new'])).toEqual(['city', 'wa']);
  });
  it.each<[string, Record<string, unknown>, string | null, boolean, string[]]>([
    ['no role yet: the two teacher questions are ours to add', {}, null, false, ['wa', 'styles', 'years', 'private']],
    ['no role yet, both saved', { teaching_styles: ['Salsa'] }, '+447700900123', false, ['years', 'private']],
    ['role on: the server list decides', {}, null, true, ['years', 'private']],
    ['years saved, 0 counts as saved', { years_teaching: 0 }, null, true, ['private']],
    ['old private lessons with no way to ask are asked', { offers_private: true }, null, true, ['years', 'private']],
    ['lessons complete', { offers_private: true, ask_choice: 'whatsapp', years_teaching: 3 }, null, true, []],
  ])('%s', (_, details, whatsapp, role, want) => {
    expect(planJourney([], { details, whatsapp }, role)).toEqual(want);
  });
  it('yes to private lessons opens three screens, yes to a partner opens the last one', () => {
    const plan = planJourney(ALL, { details: {}, whatsapp: null }, true);
    expect(sequence({ plan }, {})).toEqual([...NINE, 'years', 'private']);
    expect(sequence({ plan, priv: 'yes', partner: yes }, {})).toEqual(ORDER);
    expect(sequence({ plan, priv: 'no', partner: yes }, {})).toEqual([...NINE, 'years', 'private', 'psheet']);
    // A partner question that was not asked opens nothing.
    expect(sequence({ plan: ['private'], partner: yes }, {})).toEqual(['private']);
  });
  it('the furthest question survives an answer that takes it away', () => {
    expect(reach(['name', 'partner', 'wa', 'private'], 'psheet')).toBe(3);
    expect(reach(['name', 'city'], undefined)).toBe(0);
    expect(further('wa', 'city')).toBe('wa');
    expect(further(undefined, 'city')).toBe('city');
  });
  it('kept in the old order: the furthest place is moved so no question is jumped, once only', () => {
    const plan = ['name', 'city', 'styles', 'lead', 'face', 'wa', 'years'] as JourneyAnswers['plan'];
    expect(inNewOrder({ plan, far: 'styles' }).far).toBe('lead');
    expect(inNewOrder({ plan, far: 'wa' }).far).toBe('wa');
    expect(inNewOrder({ plan, far: 'years' }).far).toBe('years');
    expect(inNewOrder({ plan, far: 'styles', order: 2 }).far).toBe('styles');
    expect(inNewOrder({})).toEqual({});
  });
  it('counters: n of 9, then Extra n of 2, or of 3 with partner details', () => {
    expect(NINE.map((s) => counterOf(s as never, {}))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(['years', 'private', 'p1', 'p3'].map((s) => counterOf(s as never, {}))).toEqual(['Extra 1 of 2', 'Extra 2 of 2', 'Extra 2 of 2', 'Extra 2 of 2']);
    expect(['years', 'p2', 'psheet'].map((s) => counterOf(s as never, { partner: yes }))).toEqual(['Extra 1 of 3', 'Extra 2 of 3', 'Extra 3 of 3']);
  });
});

describe('what each answer saves: only what changed', () => {
  const saved = {
    teaching_styles: ['Salsa'], offers_private: true, private_lesson_types: ['Solo', 'Couple'], private_lesson_locations: ['Your home'],
    lessons_area: 'North London', travel_miles: 5, from_price_gbp: 60, first_lesson_offer: 'free', first_lesson_text: 'We chat', partner_role: 'Follower',
    beginners_welcome: true, no_partner_needed: null, ask_choice: 'whatsapp', years_teaching: 4,
  };
  it('an untouched screen sends nothing', () => {
    for (const step of ORDER) expect(lessonPatch(step, {}, saved, 4)).toEqual({});
    expect(stylesPatch({}, saved)).toEqual({});
    expect(stylesPatch({ styles: ['Salsa'] }, saved)).toEqual({});
  });
  it('shows the saved answers; an old word is not a tick', () => {
    expect(lessonFields({}, saved)).toEqual({ kinds: ['Couple'], places: ['Your home'], facts: ['Complete beginners welcome'], teaches: 'Follow', area: 'North London', miles: 5, price: '60', first: 'Free', plan: 'We chat' });
    expect(lessonFields({}, { partner_role: 'couple' }).teaches).toBeNull();
  });
  it.each<[string, Parameters<typeof lessonPatch>[0], JourneyAnswers, Record<string, unknown>]>([
    ['yes', 'private', { priv: 'yes' }, { offers_private: true }],
    ['no, never said yes', 'private', { priv: 'no' }, {}],
    ['who and where', 'p1', { kinds: ['Couple'], places: ['Online'], facts: ['No partner needed'], teaches: 'Lead' }, { private_lesson_types: ['Couple'], private_lesson_locations: ['Online'], no_partner_needed: true, partner_role: 'Leader' }],
    ['area and price', 'p2', { places: ['Your home'], area: ' Leeds ', miles: 10, price: '\u00A345', first: 'Discounted', firstPlan: 'We chat' }, { lessons_area: 'Leeds', travel_miles: 10, from_price_gbp: 45, first_lesson_offer: 'discounted', first_lesson_text: 'We chat' }],
    ['online only: no area, no miles', 'p2', { places: ['Online'], area: 'Leeds', miles: 10 }, {}],
    ['the way to ask', 'p3', { way: 'instagram' }, { ask_choice: 'instagram' }],
  ])('%s', (_, step, j, want) => expect(lessonPatch(step, j, {})).toEqual(want));
  it('taking a pick off clears it; no private lessons after yes is saved', () => {
    expect(lessonPatch('p1', { teaches: null }, saved)).toEqual({ partner_role: null });
    expect(lessonPatch('p2', { miles: null, price: '', first: null, firstPlan: ' ' }, saved)).toEqual({ travel_miles: null, from_price_gbp: null, first_lesson_offer: null, first_lesson_text: null });
    expect(lessonPatch('private', { priv: 'no' }, saved)).toEqual({ offers_private: false });
  });
  it('a price or an email the server refuses is said first', () => {
    expect(areaProblem({ price: '60.50' }, {})).toBe(PRICE_PROBLEM);
    expect(areaProblem({}, { from_price_gbp: 1200 })).toBeNull();
    expect(lessonPatch('p2', {}, { from_price_gbp: 1200 })).toEqual({});
    expect(areaProblem({ firstPlan: 'Write to me@example.com' }, {})).toBe(NO_EMAIL);
    expect(areaProblem({ places: ['My studio'], area: 'me@example.com' }, {})).toBe(NO_EMAIL);
    expect(areaProblem({ places: ['Online'], area: 'me@example.com' }, {})).toBeNull();
  });
});

describe('contacts for the ask button', () => {
  it('only a contact the button can open is offered as saved', () => {
    expect(savedContacts({ whatsapp: '+44 7700 900123', instagram: 'carlos.m' })).toEqual({ whatsapp: '+44 7700 900123', instagram: '@carlos.m' });
    expect(savedContacts({ whatsapp: '07700 900123', instagram: 'https://instagram.com/carlos' })).toEqual({ whatsapp: '', instagram: '' });
  });
});

it('answers taken to another page leave the plan, the marks and the name behind', () => {
  expect(typedOnly({ plan: ['city'], far: 'city', intent: true, role: true, again: ['city'], name: 'Carlos', years: '4' })).toEqual({ years: '4' });
});
