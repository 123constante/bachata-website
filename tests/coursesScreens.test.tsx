// Courses job 1: the drawn course card, the search line, and the organiser's course words.
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { asWallClock } from '@/lib/time/wallClock';
import type { EventPageSnapshotOccurrence } from '@/modules/event-page/types';
import { WeeksLadderBlock, type CourseSessionRow } from '@/modules/event-page/bento/blocks/WeeksLadderBlock';
import { eventResultSubtitle } from '@/lib/searchEventSubtitle';
import { courseFacts } from '@/modules/organiser/p3/model/repeat';
import { scheduleView } from '@/modules/organiser/events/schedule';

const night = (date: string, o: Partial<EventPageSnapshotOccurrence> = {}, hour = '20'): EventPageSnapshotOccurrence => ({
  occurrenceId: date,
  startsAt: asWallClock(`${date}T${hour}:00:00`),
  endsAt: asWallClock(`${date}T21:30:00`),
  localDate: asWallClock(`${date}T00:00:00`),
  timezone: 'Europe/London',
  isCancelled: false,
  cancellationReasonLabel: null,
  isLive: false,
  isPast: false,
  isUpcoming: true,
  lineup: { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] },
  ...o,
});
const DATES = ['2027-03-02', '2027-03-09', '2027-03-16', '2027-03-23'];
const card = (occs: EventPageSnapshotOccurrence[], props: Partial<Parameters<typeof WeeksLadderBlock>[0]> = {}) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <WeeksLadderBlock occurrences={occs} currentOccurrenceId={null} level="beginner" {...props} />
    </MemoryRouter>,
  ).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

const person = (id: string, name: string) => ({ id, name, avatarUrl: null, href: null, profileType: 'teacher' });

describe('course card', () => {
  it('not started: start date, day and hours, level label, no class count in the headline', () => {
    const html = card(DATES.map((d) => night(d)));
    expect(html).toContain('Starts Tue 2 Mar');
    expect(html).toContain('Tuesdays 8 to 9:30 PM');
    expect(html).toContain('Beginner');
    expect(html).not.toMatch(/week/i);
  });
  it('running: class n of N, the still-join line, the extra class tag and the cancelled row', () => {
    const occs = [night(DATES[0], { isPast: true }), night(DATES[1], { isCancelled: true }), night(DATES[2]), night(DATES[3])];
    const html = card(occs, { extraDates: new Set([DATES[3]]) });
    expect(html).toContain('Class 2 of 3 is Tue 16 Mar');
    expect(html).toContain('This course has started. Ask the organiser if you can still join.');
    expect(html).toContain('Extra class');
    expect(html).toContain('Cancelled');
  });
  it('finished: says so, whether from the dates or the server', () => {
    expect(card(DATES.map((d) => night(d, { isPast: true })))).toContain('This course has finished');
    expect(card(DATES.map((d) => night(d)), { courseFinished: true })).toContain('This course has finished');
  });
  it('different times: no single day-and-time line', () => {
    expect(card([night(DATES[0]), night(DATES[1], {}, '19')])).not.toContain('Tuesdays');
  });
  it('session rows: title and teachers; a default title leaves only the teacher line', () => {
    const rows: CourseSessionRow[] = [
      { id: 'a', title: 'Sensual basics', teachers: [person('1', 'Alex Lee'), person('2', 'Bo Kim')] },
      { id: 'b', title: null, teachers: [person('3', 'Cy Day')] },
    ];
    const html = card(DATES.map((d) => night(d)), { sessions: rows });
    expect(html).toContain('Sensual basics with Alex Lee and Bo Kim');
    expect(html).toContain('with Cy Day');
  });
});

describe('search line', () => {
  const row = { city_slug: 'london-gb', start_time: null };
  it.each([
    [{ state: 'coming' as const, date: '2027-03-02' }, 'Course starts Tue 2 Mar \u00b7 London'],
    [{ state: 'running' as const, n: 3, of: 8 }, 'Course, class 3 of 8 \u00b7 London'],
    [{ state: 'finished' as const }, 'Course finished \u00b7 London'],
    [{ state: 'coming' as const }, 'Course \u00b7 London'],
  ])('%o', (course, words) => {
    expect(eventResultSubtitle({ ...row, course })?.replace(',  ', ' ')).toBe(words);
  });
});

describe('organiser course words', () => {
  const date = (occurrence_date: string, block_no: number | null = null) => ({ occurrence_date, block_no, lifecycle_status: 'scheduled' });
  it('counts Class n of N inside the run of the next class', () => {
    const ws = { classCount: 5, lastClassDate: null, series: { removed_dates: [] }, dates: [date('2027-01-05'), date('2027-01-12'), date('2027-03-02', 2), date('2027-03-09', 2), date('2027-03-16', 2)] };
    expect(courseFacts(ws, '2027-03-03')).toMatchObject({ classCount: 3, next: { n: 2, date: '2027-03-09' } });
  });
  it('a weekly picked list reads by its weekday; a gappy one stays chosen dates', () => {
    const series = { format: 'course', lifecycle_status: 'live', recurrence_rule: { mode: 'custom', dates: [] } } as never;
    const view = (days: string[]) => scheduleView(series, days.map((d) => date(d)) as never).pattern;
    expect(view(['2027-03-07', '2027-03-14', '2027-03-21'])).toBe('Every Sunday');
    expect(view(['2027-03-07', '2027-03-28'])).toBe('On chosen dates');
  });
});
