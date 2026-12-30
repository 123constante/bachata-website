import { describe, expect, it } from 'vitest';
import { isDoorNightOver, nightNotOpenYet, untimedFestivalDoorNight, type ListedNight } from '@/lib/doorNight';

// Prod shape (2026-12-30, counts only): a festival holds one date, its first day; its days are programme days.
const night = (date: string, start: string | null = null): ListedNight => ({ id: date, date, start, runs: true });
const program = [0, 1, 2].map((o) => ({ day: { date_offset_days: o } }));
const series = { startDate: '2027-02-05', program };
const at = (day: string) => new Date(`${day}T21:00:00Z`);
const open = (nights: ListedNight[], day: string) => nights.find((n) => n.runs && !isDoorNightOver(n, at(day)))?.date ?? null;

describe('untimedFestivalDoorNight', () => {
  it.each([
    ['day 1', '2027-02-05', '2027-02-05'],
    ['a middle day', '2027-02-06', '2027-02-05'],
    ['the last day', '2027-02-07', '2027-02-05'],
    ['the day after the last', '2027-02-08', null],
  ])('%s', (_n, day, open_) => {
    const nights = untimedFestivalDoorNight([night('2027-02-05')], series);
    expect(open(nights, day)).toBe(open_);
    expect(nightNotOpenYet(nights, { festival: true, hasMore: false }, at(day))).toBeNull();
  });

  it('only the first and last day stored: the first night until the last day, then the last night', () => {
    const nights = untimedFestivalDoorNight([night('2027-02-05'), night('2027-02-07')], series);
    expect(['2027-02-05', '2027-02-06', '2027-02-07', '2027-02-08'].map((d) => open(nights, d)))
      .toEqual(['2027-02-05', '2027-02-05', '2027-02-07', null]);
  });

  it('a night after the programme span (an old start date) is never ended early', () => {
    const nights = [night('2027-02-05')];
    expect(untimedFestivalDoorNight(nights, { startDate: '2026-02-05', program })).toEqual(nights);
  });

  it('a timed night is left as it was', () => {
    const timed = [night('2027-02-05', '2027-02-05T20:00:00+00:00')];
    expect(untimedFestivalDoorNight(timed, series)).toEqual(timed);
    expect(open(timed, '2027-02-06')).toBeNull();
  });

  it('no start date stored: counted from the first date', () => {
    expect(open(untimedFestivalDoorNight([night('2027-02-05')], { startDate: null, program }), '2027-02-07')).toBe('2027-02-05');
  });

  it.each([['no programme days', []], ['no programme', null]])('%s: unchanged', (_n, p) => {
    const nights = [night('2027-02-05')];
    expect(untimedFestivalDoorNight(nights, { startDate: '2027-02-05', program: p })).toEqual(nights);
  });
});
