import { describe, expect, it } from 'vitest';
import { festivalDays, festivalRangeWords, festivalShortWords, lastFestivalDay } from '../festivalDays';

describe('lastFestivalDay', () => {
  it('end 02:00 next day is the day before', () => expect(lastFestivalDay('2026-02-06', '2026-02-09T02:00:00+00')).toBe('2026-02-08'));
  it('end 23:00 same day stays', () => expect(lastFestivalDay('2026-02-06', '2026-02-08T23:00:00+00')).toBe('2026-02-08'));
  it('end 16:00 stays', () => expect(lastFestivalDay('2026-02-06', '2026-02-08 16:00:00+00')).toBe('2026-02-08'));
  it('end 11:59 rolls back, 12:00 does not', () => {
    expect(lastFestivalDay('2026-02-06', '2026-02-08T11:59:00+00')).toBe('2026-02-07');
    expect(lastFestivalDay('2026-02-06', '2026-02-08T12:00:00+00')).toBe('2026-02-08');
  });
  it('no end or junk: first day', () => {
    expect(lastFestivalDay('2026-02-06', null)).toBe('2026-02-06');
    expect(lastFestivalDay('2026-02-06', 'nonsense')).toBe('2026-02-06');
  });
  it('end with no time part does not move the last day back', () => {
    expect(lastFestivalDay('2026-02-06', '2026-02-08')).toBe('2026-02-08');
    expect(festivalDays('2026-02-06', '2026-02-08')).toHaveLength(3);
  });
  it('never earlier than the first day', () => expect(lastFestivalDay('2026-02-06', '2026-02-06T01:00:00+00')).toBe('2026-02-06'));
  it('month boundary', () => expect(festivalDays('2026-01-30', '2026-02-02T01:00:00+00')).toEqual(['2026-01-30', '2026-01-31', '2026-02-01']));
});

describe('festivalDays / words', () => {
  it('three days', () => {
    const d = festivalDays('2026-02-06', '2026-02-08T23:00:00+00');
    expect(d).toEqual(['2026-02-06', '2026-02-07', '2026-02-08']);
    expect(festivalRangeWords(d)).toBe('Friday 6 to Sunday 8 February');
  });
  it('one day', () => expect(festivalRangeWords(festivalDays('2026-02-06', null))).toBe('Friday 6 February'));
  it('across months', () => expect(festivalRangeWords(festivalDays('2026-01-30', '2026-02-01T20:00:00+00'))).toBe('Friday 30 January to Sunday 1 February'));
  it('caps a runaway end', () => expect(festivalDays('2026-02-06', '2027-02-08T20:00:00+00')).toHaveLength(14));
});

describe('festivalShortWords: the page title', () => {
  it.each([
    ['2026-12-18', '2026-12-21T02:00:00+00', 'Fri 18 to Sun 20 Dec'],
    ['2026-01-30', '2026-02-01T20:00:00+00', 'Fri 30 Jan to Sun 1 Feb'],
    ['2026-02-06', null, 'Fri 6 Feb'],
  ])('%s, end %s', (first, end, words) => expect(festivalShortWords(festivalDays(first, end))).toBe(words));
});
