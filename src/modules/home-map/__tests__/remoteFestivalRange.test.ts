import { describe, expect, it } from 'vitest';
import { remoteFestivalRange } from '../mapListDerivations';

describe('remoteFestivalRange', () => {
  it.each([
    ['flag on, multi-day', '2027-02-11', '2027-02-14', true, '11–14 February'],
    ['flag on, cross-month', '2027-03-29', '2027-04-01', true, '29 March – 1 April'],
    ['flag on, null end', '2027-02-11', null, true, null],
    ['flag on, same day', '2027-02-11', '2027-02-11', true, null],
    ['flag on, end before start', '2027-02-11', '2027-02-10', true, null],
    ['flag on, undefined end (v1 fallback)', '2027-02-11', undefined, true, null],
    ['flag off, multi-day', '2027-02-11', '2027-02-14', false, null],
  ])('%s', (_n, s, e, on, want) => {
    expect(remoteFestivalRange(s, e, on)).toBe(want);
  });
});
