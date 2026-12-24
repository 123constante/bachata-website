import { describe, expect, it } from 'vitest';
import { GO_LIVE_BLOCKERS, UNKNOWN_ITEM_LABEL } from '../../../shared/goLiveKeys';
import { autoFromOf, putLiveLabel, whatsLeft } from '../whatsLeft';

const m = (...codes: string[]) => codes.map((code) => ({ code, section: 'x' }));

describe('whatsLeft: every server code has one red place with words', () => {
  it.each([
    ['venue', 'where', 'Add a venue'], ['city', 'where', 'Add a venue'], ['country', 'where', 'Pick a city with a country'],
    ['upcoming_date', 'dates', 'Add a date'], ['first_date_past', 'dates', 'Pick a new date'],
    ['session', 'class', 'Add a class or party'], ['no_session_first_date', 'class', 'Add a class or party on the first day'], ['bad_session_times', 'class', 'Fix a class time'],
    ['cover', 'flyer', 'Add a flyer'], ['no_flyer', 'flyer', 'Add a flyer'], ['name', 'name', 'Add an event name'], ['organiser', 'orgs', 'Link an active organiser'],
    ['description', 'about', 'Write a description'], ['no_payment', 'pay', 'Add a way to pay'], ['ticket_link', 'tickets', 'Add a ticket link'], ['ticket_payouts', 'tickets', 'Set up payouts'],
    ['brand_new_code', 'other', UNKNOWN_ITEM_LABEL],
  ])('%s', (code, key, words) => { expect(whatsLeft(m(code), [], null)).toEqual([{ key, words }]); });
  it('the table above misses no code of the map', () => {
    for (const code of Object.keys(GO_LIVE_BLOCKERS)) expect(whatsLeft(m(code), [], null)).toHaveLength(1);
  });
  // The six drafts on prod, read 2026-12-24.
  it.each([
    [['venue', 'city', 'upcoming_date', 'session', 'organiser', 'no_session_first_date'], null, ['where', 'dates', 'class', 'orgs']],
    [['venue', 'city', 'cover', 'organiser', 'first_date_past', 'no_flyer'], '2026-12-25', ['where', 'flyer', 'orgs']],
    [['upcoming_date', 'session', 'organiser', 'no_session_first_date', 'first_date_past', 'no_payment'], null, ['class', 'orgs', 'dates', 'pay']],
    [['upcoming_date', 'cover', 'first_date_past', 'no_payment', 'no_flyer'], null, ['flyer', 'dates', 'pay']],
    [['session', 'no_session_first_date', 'first_date_past', 'no_payment'], '2026-12-25', ['class', 'pay']],
    [['upcoming_date', 'first_date_past', 'no_payment'], null, ['dates', 'pay']],
  ])('%j from %s', (codes, auto, keys) => { expect(whatsLeft(m(...codes), [], auto).map((p) => p.key)).toEqual(keys); });
  it('all dates passed asks for a new date, not one more', () => { expect(whatsLeft(m('upcoming_date', 'first_date_past'), [], null)).toEqual([{ key: 'dates', words: 'Pick a new date' }]); });
  it('class cards replace the add box, and show even when the server names none', () => {
    const bad = [{ index: 1, noStart: true }, { index: 2, noStart: false }];
    const cards = [{ key: 'class:1', words: 'Add a start time' }, { key: 'class:2', words: 'Fix the class time' }];
    expect(whatsLeft(m('session'), bad, null)).toEqual(cards);
    expect(whatsLeft([], bad, null)).toEqual(cards);
  });
});

describe('autoFromOf', () => {
  const d = (occurrence_date: string, lifecycle_status = 'scheduled', added_by_hand = false) => ({ occurrence_date, lifecycle_status, added_by_hand });
  const past = m('first_date_past');
  it('skips passed, cancelled and hand-added dates', () => {
    expect(autoFromOf(past, [d('2026-12-20'), d('2026-12-25', 'cancelled'), d('2026-12-26', 'scheduled', true), d('2027-01-08'), d('2027-01-01')], '2026-12-24', true)).toBe('2027-01-01');
  });
  it('null without a rule, without a coming date, or when no date has passed', () => {
    expect(autoFromOf(past, [d('2027-01-01')], '2026-12-24', false)).toBeNull();
    expect(autoFromOf(past, [d('2026-12-20')], '2026-12-24', true)).toBeNull();
    expect(autoFromOf(m('venue'), [d('2027-01-01')], '2026-12-24', true)).toBeNull();
  });
});

it('the button counts', () => { expect([0, 1, 3].map(putLiveLabel)).toEqual(['Put it live', 'Put it live \u00B7 1 thing left', 'Put it live \u00B7 3 things left']); });
