// @vitest-environment jsdom
/** What this phone keeps about the journey: ticked styles and extras already answered, per person, gone at sign-out. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PERSON_SCOPED_LOCAL_PREFIXES } from '@/lib/personScopedStorage';
import { planJourney } from '../journeyState';
import { KEPT_PREFIX, askedExtras, keepStyles, keptStyles, markExtra } from '../phoneMemory';

afterEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

describe('phone memory', () => {
  it('styles: kept per person, an empty list forgets them and nothing is left behind', () => {
    keepStyles('u1', ['Salsa']);
    expect(keptStyles('u1')).toEqual(['Salsa']);
    expect(keptStyles('u2')).toEqual([]);
    keepStyles('u1', []);
    expect(localStorage.length).toBe(0);
  });
  it('extras: marked once, unmarked again, and the styles stay', () => {
    keepStyles('u1', ['Salsa']);
    markExtra('u1', 'years', true); markExtra('u1', 'years', true); markExtra('u1', 'private', true);
    expect(askedExtras('u1')).toEqual(['years', 'private']);
    markExtra('u1', 'years', false);
    expect(askedExtras('u1')).toEqual(['private']);
    expect(keptStyles('u1')).toEqual(['Salsa']);
  });
  it.each(['not json', 'null', '7', '{"styles":"Salsa","asked":{"a":1}}', '{"styles":[1,"Salsa"]}'])('a broken note on the phone (%s) never breaks the page', (raw) => {
    localStorage.setItem(KEPT_PREFIX + 'u1', raw);
    expect(keptStyles('u1').every((s) => s === 'Salsa')).toBe(true);
    expect(askedExtras('u1')).toEqual([]);
  });
  it('storage blocked: nothing kept, no error', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    keepStyles('u1', ['Salsa']);
    expect(keptStyles('u1')).toEqual([]);
  });
  it('sign-out clears it', () => expect(PERSON_SCOPED_LOCAL_PREFIXES).toContain(KEPT_PREFIX));
});

describe('the plan leaves out extras answered before, never a must-answer question', () => {
  const saved = { details: { teaching_styles: ['Salsa'] }, whatsapp: '+44 7700 900123' };
  it.each<[string[], string[]]>([[[], ['years', 'private']], [['years'], ['private']], [['years', 'private'], []]])('asked %j: extras %j', (asked, want) => {
    expect(planJourney([], saved, true, asked)).toEqual(want);
  });
  it('the server still asks for WhatsApp: it stays in', () => {
    expect(planJourney(['whatsapp'], { ...saved, whatsapp: null }, true, ['years', 'private'])).toEqual(['wa']);
  });
});
