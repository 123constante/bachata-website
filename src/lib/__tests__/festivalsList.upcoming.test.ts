import { describe, expect, it } from 'vitest';
import { filterUpcomingFestivals, type FestivalListItem } from '@/lib/festivalsList';

const fest = (date: string | null, end_date?: string | null): FestivalListItem => ({
  id: 'f', name: 'F', city: null, date, start_time: null, poster_url: null, end_date,
});

describe('filterUpcomingFestivals: listed through the end date (London keys)', () => {
  it.each([
    ['starts later', fest('2027-05-10', '2027-05-12'), true],
    ['running, day 2', fest('2027-04-30', '2027-05-02'), true],
    ['last day', fest('2027-04-29', '2027-05-01'), true],
    ['ended yesterday', fest('2027-04-28', '2027-04-30'), false],
    ['no end date, today', fest('2027-05-01', null), true],
    ['no end date, yesterday', fest('2027-04-30'), false],
    ['end before start counts as one day', fest('2027-05-03', '2027-04-01'), true],
    ['no date', fest(null, null), false],
  ])('%s', (_name, row, listed) => {
    expect(filterUpcomingFestivals([row], '2027-05-01')).toHaveLength(listed ? 1 : 0);
  });
});
