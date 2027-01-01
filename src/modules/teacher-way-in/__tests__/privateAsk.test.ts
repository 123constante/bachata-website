/** Private lessons rules: the ask link, the price box, when an area is asked for, and a style's label against the name we store. */
import { describe, expect, it } from 'vitest';
import { ALSO_CALLED, STYLE_NAMES, styleGroups, tidyStyles } from '@/modules/areas/shared/teachingStyles';
import { lessonFields, savedContacts, stylesPatch } from '../journeyState';
import { afterSave, contactToSave } from '../lessonSave';
import { areaNeeded, askHref, priceOf } from '../privateAsk';

describe('the link behind "Ask about lessons"', () => {
  it.each<[Parameters<typeof askHref>[0], string, RegExp | null]>([
    ['whatsapp', '+44 7700 900123', /^https:\/\/wa\.me\/447700900123\?text=Hi!%20I%20saw%20your%20page/],
    ['whatsapp', ' +447700900123 ', /^https:\/\/wa\.me\/447700900123\?/],
    ['whatsapp', '07700 900123', null],
    ['whatsapp', 'carlos@example.com', null],
    ['whatsapp', '', null],
    ['instagram', '@carlos.m', /^https:\/\/ig\.me\/m\/carlos\.m$/],
    ['instagram', 'carlos_m', /^https:\/\/ig\.me\/m\/carlos_m$/],
    ['instagram', 'carlos m', null],
    ['instagram', 'https://instagram.com/carlos', null],
    ['instagram', 'a'.repeat(31), null],
    ['instagram', 'x/../y', null],
    ['instagram', '', null],
  ])('%s %j', (way, value, want) => {
    const href = askHref(way, value);
    if (want) expect(href).toMatch(want); else expect(href).toBeNull();
  });
});

describe('the price box', () => {
  it.each<[string, number | null | 'bad']>([
    ['', null], ['   ', null], ['60', 60], [' 60 ', 60], ['\u00A360', 60], ['\u00A3 60', 60], ['1', 1], ['999', 999],
    ['0', 'bad'], ['1000', 'bad'], ['60.50', 'bad'], ['-5', 'bad'], ['sixty', 'bad'], ['60 per hour', 'bad'],
  ])('%j -> %j', (typed, want) => expect(priceOf(typed)).toBe(want));
});

it.each<[string[], boolean]>([
  [[], false], [['Online'], false], [['My studio'], true], [['Your home'], true], [['Online', 'Your home'], true],
])('an area is asked for %j: %s', (places, want) => expect(areaNeeded(places)).toBe(want));

describe('a style is shown with its other name and stored without it', () => {
  it('every other name belongs to a listed style and is not a name of its own', () => {
    for (const [name, also] of Object.entries(ALSO_CALLED)) {
      expect(STYLE_NAMES).toContain(name);
      expect(STYLE_NAMES).not.toContain(also);
      expect(tidyStyles([also])).toEqual([name]);
    }
  });
  it('the offered ticks are the stored names, and those are what is sent', () => {
    expect(styleGroups([]).flatMap((g) => g.options)).toEqual([...STYLE_NAMES]);
    expect(stylesPatch({ styles: ['Dominican bachata'] }, {})).toEqual({ teaching_styles: ['Dominican bachata'] });
  });
});

it('after a save, old saved words stay beside the new ticks, as the server keeps them', () => {
  const next = afterSave({ private_lesson_types: ['Solo', 'Couple'], lessons_area: 'Leeds' }, { private_lesson_types: ['Small group'], lessons_area: null });
  expect(next).toEqual({ private_lesson_types: ['Small group', 'Solo'], lessons_area: null });
  expect(lessonFields({}, next).kinds).toEqual(['Small group']);
});

describe('the contact behind the ask button', () => {
  it.each<[string, string]>([
    ['07700 900123', '+447700900123'],
    ['020 7946 0000', '020 7946 0000'],
  ])('a typed %s is sent as %s', (typed, want) => {
    expect(contactToSave({ way: 'whatsapp', ways: { whatsapp: typed, instagram: '' } }, {}, { whatsapp: null, instagram: null })).toEqual({ whatsapp: want });
  });
  const mine = { whatsapp: '+44 7700 900123', instagram: null };
  it('a saved one that opens is reused: nothing but the choice is stored', () => {
    expect(contactToSave({ way: 'whatsapp' }, {}, mine)).toBeNull();
    expect(contactToSave({}, { ask_choice: 'whatsapp' }, mine)).toBeNull();
    expect(contactToSave({}, {}, mine)).toBeNull();
  });
  it('a missing or unusable one is typed and saved', () => {
    expect(contactToSave({ way: 'instagram', ways: { whatsapp: '', instagram: ' @carlos.m ' } }, {}, mine)).toEqual({ instagram: 'carlos.m' });
    expect(savedContacts({ whatsapp: '07700', instagram: null }).whatsapp).toBe('');
    expect(contactToSave({ way: 'whatsapp', ways: { whatsapp: '+44 7700 900999', instagram: '' } }, {}, { whatsapp: '07700', instagram: null })).toEqual({ whatsapp: '+44 7700 900999' });
  });
});
