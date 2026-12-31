import { describe, expect, it } from 'vitest';
import { hoursToDoorNight, isDoorNightOver, isDoorNotOpenYet } from '@/lib/doorNight';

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

const night = (date: string, time: string | null = '19:30') => ({ date, start: time ? `${date}T${time}:00+00:00` : null });

describe('London either side of the 2027 clock changes (28 March, 31 October)', () => {
  it.each([
    ['27 March, GMT', '2027-03-27', '2027-03-27T19:30:00Z'],
    ['28 March, BST', '2027-03-28', '2027-03-28T18:30:00Z'],
    ['30 October, BST', '2027-10-30', '2027-10-30T18:30:00Z'],
    ['31 October, GMT', '2027-10-31', '2027-10-31T19:30:00Z'],
  ])('%s: the same answer for no zone, London, UTC, blank and unknown', (_n, date, start) => {
    for (const zone of [undefined, null, 'Europe/London', 'UTC', '', 'Not/AZone']) {
      expect(hoursToDoorNight(night(date), at(start), zone)).toBe(0);
    }
  });
});

describe('the event clock: Mumbai and New York', () => {
  it.each([
    ['Mumbai: 19:30 is 14:00Z', 'Asia/Kolkata', '2027-01-05T14:00:00Z'],
    ['New York in winter: 19:30 is 00:30Z next day', 'America/New_York', '2027-01-06T00:30:00Z'],
  ])('%s', (_n, zone, start) => expect(hoursToDoorNight(night('2027-01-05'), at(start), zone)).toBe(0));
  it.each([
    ['Mumbai: its today is already the night', 'Asia/Kolkata', '2027-01-04T19:00:00Z', false],
    ['Mumbai: still the day before, more than 6 hours away', 'Asia/Kolkata', '2027-01-04T18:00:00Z', true],
    ['New York: London is on the day, New York is not', 'America/New_York', '2027-01-05T03:00:00Z', true],
    ['New York: its own day', 'America/New_York', '2027-01-05T05:30:00Z', false],
  ])('not open yet: %s', (_n, zone, now, want) => expect(isDoorNotOpenYet(night('2027-01-05'), at(now), zone)).toBe(want));
  it.each([
    ['Mumbai', 'Asia/Kolkata', '2027-01-06T01:59:00Z', '2027-01-06T02:01:00Z'],
    ['New York', 'America/New_York', '2027-01-06T12:29:00Z', '2027-01-06T12:31:00Z'],
  ])('over 12 hours after the local start: %s', (_n, zone, before, after) => {
    expect(isDoorNightOver(night('2027-01-05'), at(before), zone)).toBe(false);
    expect(isDoorNightOver(night('2027-01-05'), at(after), zone)).toBe(true);
  });
  it('a date with no time is over when its local day ends', () => {
    expect(isDoorNightOver(night('2027-01-05', null), at('2027-01-05T18:29:00Z'), 'Asia/Kolkata')).toBe(false);
    expect(isDoorNightOver(night('2027-01-05', null), at('2027-01-05T18:31:00Z'), 'Asia/Kolkata')).toBe(true);
  });
});
