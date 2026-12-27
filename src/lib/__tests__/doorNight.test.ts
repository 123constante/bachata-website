import { describe, expect, it } from 'vitest';
import { hoursToDoorNight, isDoorNotOpenYet } from '@/lib/doorNight';

// materialised_start_utc is London wall-clock digits with a Z, as prod stores it.
const at = (iso: string) => new Date(iso);
describe('isDoorNotOpenYet', () => {
  it.each([
    ['days before', { date: '2027-01-05', start: '2027-01-05T19:30:00+00:00' }, '2027-01-01T12:00:00Z', true],
    ['the evening before', { date: '2027-01-05', start: '2027-01-05T19:30:00+00:00' }, '2027-01-04T22:00:00Z', true],
    ['the morning of the night', { date: '2027-01-05', start: '2027-01-05T19:30:00+00:00' }, '2027-01-05T00:01:00Z', false],
    ['on the night', { date: '2027-01-05', start: '2027-01-05T19:30:00+00:00' }, '2027-01-05T21:00:00Z', false],
    ['just after midnight, night still on', { date: '2027-01-05', start: '2027-01-05T19:30:00+00:00' }, '2027-01-06T00:30:00Z', false],
    ['a 00:30 start, 5 hours before', { date: '2027-01-05', start: '2027-01-05T00:30:00+00:00' }, '2027-01-04T19:30:00Z', false],
    ['a 00:30 start, 7 hours before', { date: '2027-01-05', start: '2027-01-05T00:30:00+00:00' }, '2027-01-04T17:30:00Z', true],
    ['no time: midnight, 5 hours before', { date: '2027-01-05', start: null }, '2027-01-04T19:00:00Z', false],
    ['no time: midnight, 7 hours before', { date: '2027-01-05', start: null }, '2027-01-04T17:00:00Z', true],
    ['summer: London is already on the day', { date: '2027-07-06', start: '2027-07-06T19:30:00+00:00' }, '2027-07-05T23:30:00Z', false],
    ['a past night', { date: '2027-01-05', start: '2027-01-05T19:30:00+00:00' }, '2027-01-20T12:00:00Z', false],
  ] as const)('%s', (_n, night, now, want) => expect(isDoorNotOpenYet(night, at(now))).toBe(want));
  it('summer hours are read in London time', () =>
    expect(hoursToDoorNight({ date: '2027-07-06', start: '2027-07-06T19:30:00+00:00' }, at('2027-07-06T17:30:00Z'))).toBe(1));
});
