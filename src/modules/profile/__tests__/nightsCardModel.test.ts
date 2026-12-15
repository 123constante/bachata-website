import { describe, expect, it } from 'vitest';
import { countdownChip, seriesTicketVenue, ticketDateParts, ticketVenue, ticketWeekdayLine } from '../nightsCardModel';

describe('ticketDateParts', () => {
  it.each([
    ['2026-12-13', { day: '13', month: 'Dec', weekday: 'Sunday' }],
    ['2026-12-06', { day: '6', month: 'Dec', weekday: 'Sunday' }],
    ['2026-01-01', { day: '1', month: 'Jan', weekday: 'Thursday' }],
    ['2028-02-29', { day: '29', month: 'Feb', weekday: 'Tuesday' }],
  ])('%s', (key, want) => expect(ticketDateParts(key)).toEqual(want));
  it('midnight-London event keeps its own wall-clock day (key, not an instant)', () => {
    // BST: 2026-07-04 00:00 London is 2026-07-03T23:00Z; the key is the wall-clock date.
    expect(ticketDateParts('2026-07-04')).toMatchObject({ day: '4', weekday: 'Saturday' });
  });
  it.each([null, undefined, '', 'soon', '2026-13-01', '2026-12-00', '2026-12-13T20:00'])('%j -> null', (k) =>
    expect(ticketDateParts(k as string | null)).toBeNull());
});

describe('ticket venue / weekday line', () => {
  it('venue only, no city, trimmed', () => {
    expect(ticketVenue('  Casa Bachata ')).toBe('Casa Bachata');
    expect(ticketVenue('')).toBeNull();
    expect(ticketVenue(null)).toBeNull();
  });
  it('series uses the first date venue', () => {
    expect(seriesTicketVenue([{ location: 'A' }, { location: 'B' }])).toBe('A');
    expect(seriesTicketVenue([{ location: null }, { location: 'B' }])).toBeNull();
    expect(seriesTicketVenue([])).toBeNull();
  });
  it('time follows the weekday on singles only', () => {
    expect(ticketWeekdayLine('Saturday', '8:00pm')).toBe('Saturday ' + String.fromCharCode(0xb7) + ' 8:00pm');
    expect(ticketWeekdayLine('Saturday', null)).toBe('Saturday');
  });
  it('chip text unchanged', () => {
    expect(countdownChip('2026-12-13', '2026-12-12')).toEqual({ text: 'Tomorrow', soon: true });
    expect(countdownChip('2026-12-19', '2026-12-12')).toEqual({ text: 'next week', soon: false });
  });
});
