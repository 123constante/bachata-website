import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
import { cancelEnvelope, dayWord, festivalStop, oneOffStop, planCancel, stillThere, type SaysCancelled } from '../cancelPlan';
import { fetchDatePeople } from '../soldRead';
import type { DateDetail } from '../../shared/seriesModel';
import type { MatchDate, MatchSeries } from '../match';

const TODAY = '2026-12-31';
const on = (date: string, o: Partial<MatchDate> = {}): MatchDate => ({ occurrence_id: `o-${date}`, date, start: '19:30', end: '23:00', cancelled: false, venue_name: 'Hall', city: null, own_cover_url: null, ...o });
const SERIES: MatchSeries = { series_id: 's1', name: 'Tuesday Practice', status: 'live', organisers: [], venue_name: 'Hall', city: null, dates: [on('2027-01-05'), on('2027-01-12'), on('2027-01-19', { cancelled: true })] };
const says = (dates: string[], o: Partial<SaysCancelled> = {}, guessed = false): SaysCancelled => ({
  moved: false, lastDays: [], movedFrom: null, movedTo: null, facts: { title: 'Tuesday Practice', organiser: null, venue: null, start: null, end: null, dates, yearGuessed: guessed }, ...o,
});
const moved = (movedFrom: string | null, movedTo: string | null, dates: string[] = []) => says(dates, { moved: true, movedFrom, movedTo });
const plan = (s: SaysCancelled, series = SERIES, picked?: string) => planCancel(s, series, picked, TODAY);
const detail = (date: string, o: Partial<DateDetail> = {}) => ({ occurrenceId: `o-${date}`, date, version: 3, cancelled: false, ...o }) as DateDetail;
const event = (format: string, festival_id: string | null = null) => ({ id: 's1', version: 7, format, festival_id }) as never;

describe('which date, and what stops it', () => {
  it.each<[string, SaysCancelled, MatchSeries, string | null, RegExp | null]>([
    ['cancelled', says(['2027-01-12']), SERIES, '2027-01-12', null],
    ['today', says([TODAY]), { ...SERIES, dates: [on(TODAY)] }, TODAY, null],
    ['yesterday, a party past midnight', says(['2026-12-30']), SERIES, null, /Wed 30 Dec has passed/],
    ['already cancelled', says(['2027-01-19']), SERIES, null, /Tue 19 Jan is already cancelled/],
    ['not on the calendar', says(['2027-01-13']), SERIES, null, /Wed 13 Jan is not on the calendar/],
    ['no dates at all', says([]), { ...SERIES, dates: [] }, null, /no coming date/],
    ['no date printed: nothing is picked', says([]), SERIES, null, null],
    ['a guessed year', says(['2026-01-12'], {}, true), SERIES, '2027-01-12', null],
    ['a far date', says(['2029-04-06']), { ...SERIES, dates: [on('2029-04-06')] }, '2029-04-06', null],
    ['on again on the day of a cancelled one', says(['2027-01-19']), { ...SERIES, dates: [...SERIES.dates, on('2027-01-19', { occurrence_id: 'second' })] }, '2027-01-19', null],
    ['moved', moved('2027-01-12', '2027-01-13'), SERIES, '2027-01-12', null],
    ['moved, old day only in the dates', moved(null, '2027-01-13', ['2027-01-12', '2027-01-13']), SERIES, '2027-01-12', null],
    ['moved, no new day', moved('2027-01-12', null), SERIES, null, /does not say the new date/],
    ['moved onto its own date', moved('2027-01-12', '2027-01-05'), SERIES, null, /already has a date on Tue 5 Jan,/],
    ['moved onto a cancelled date', moved('2027-01-12', '2027-01-19'), SERIES, null, /already has a date on Tue 19 Jan \(a cancelled one\)/],
    ['moved to a day that has passed', moved('2027-01-12', '2026-12-30'), SERIES, null, /The new date on the flyer, Wed 30 Dec, has passed/],
    ['moved to the same day', moved('2027-01-12', '2027-01-12'), SERIES, null, /as the old date and the new one/],
    ['moved, the old day has passed', moved('2026-12-29', '2027-01-13'), SERIES, null, /has passed, so it cannot be moved/],
  ])('%s', (_n, s, series, date, stop) => {
    const job = plan(s, series);
    expect(job.date?.date ?? null).toBe(date);
    if (stop) expect(job.stop).toMatch(stop); else expect(job.stop).toBeNull();
  });
  it('several cancelled dates are listed, and none can be saved', () => {
    const job = plan(says(['2026-12-29', '2027-01-05', '2027-01-13', '2027-01-19']));
    expect(job.many.map((x) => x.note)).toEqual(['Date passed', 'On the calendar', 'Not on the calendar', 'Already cancelled']);
    expect([job.date, cancelEnvelope(job, event('recurring'), detail('2027-01-05'))]).toEqual([null, null]);
  });
  it('a date is picked by hand only when the flyer names none', () => {
    expect(plan(says([]), SERIES, '2027-01-05')).toMatchObject({ pick: true, date: { date: '2027-01-05' } });
    expect(plan(says(['2027-01-12']), SERIES, '2027-01-05')).toMatchObject({ pick: false, date: { date: '2027-01-12' } });
    expect(plan(says([]), SERIES, '2027-01-19').date).toBeNull();
    expect(plan(moved(null, '2027-01-05'), SERIES, '2027-01-12')).toMatchObject({ pick: true, stop: expect.stringContaining('already has a date') });
  });
  it.each<[string, SaysCancelled, string[], string | null, string | null, RegExp | null]>([
    ['passed last week, next year is on the calendar', says(['2026-12-30'], {}, true), ['2027-12-30'], null, null, /Wed 30 Dec has passed/],
    ['not on, the same day next year is', says(['2027-01-08'], {}, true), ['2028-01-08'], null, null, /Fri 8 Jan is not on the calendar/],
    ['a year too far on', says(['2028-01-12'], {}, true), ['2027-01-12'], '2027-01-12', null, null],
    ['moved to next year, printed', { ...moved('2027-07-20', '2028-02-14'), facts: says(['2027-07-20'], {}, true).facts }, ['2027-07-20'], '2027-07-20', '2028-02-14', null],
    ['moved over eight months on', { ...moved('2027-01-10', '2027-09-20'), facts: says(['2027-01-10'], {}, true).facts }, ['2027-01-10'], '2027-01-10', '2027-09-20', null],
    ['brought forward', { ...moved('2027-01-12', '2027-01-10'), facts: says(['2027-01-12'], {}, true).facts }, ['2027-01-12'], '2027-01-12', '2027-01-10', null],
    ['new day passed yesterday, a guess', { ...moved('2027-01-12', '2026-12-30'), facts: says(['2027-01-12'], {}, true).facts }, ['2027-01-12'], null, null, /has passed/],
    ['moved, nothing else printed, last year read', moved('2026-01-08', '2026-01-09'), ['2027-01-08'], '2027-01-08', '2027-01-09', null],
  ])('the year: %s', (_n, s, dates, date, to, stop) => {
    const job = plan(s, { ...SERIES, dates: dates.map((x) => on(x)) });
    expect([job.date?.date ?? null, job.to]).toEqual([date, to]);
    if (stop) expect(job.stop).toMatch(stop); else expect(job.stop).toBeNull();
  });
  it('a day far off is said with its year', () => {
    expect([dayWord('2027-01-12', TODAY), dayWord('2028-02-14', TODAY)]).toEqual(['Tue 12 Jan', 'Mon 14 Feb 2028']);
  });
  it('a range is every date in it, but a festival over three days is one date', () => {
    const range = { ...says(['2027-01-05']), lastDays: ['2027-01-19'] };
    expect(plan(range)).toMatchObject({ date: null, many: [{ date: '2027-01-05' }, { date: '2027-01-12' }, { date: '2027-01-19' }] });
    expect(plan(range, { ...SERIES, dates: [on('2027-01-05')] }).date?.date).toBe('2027-01-05');
  });
  it('a move says which other days it leaves alone', () => {
    expect(plan(moved('2027-01-12', '2027-01-13', ['2027-01-05', '2027-01-12', '2027-01-13'])).also).toEqual(['2027-01-05']);
    // The new day, read in the wrong year, is not another day.
    const over = { ...moved('2027-12-28', '2027-01-04'), facts: says(['2027-01-04', '2027-12-28'], {}, true).facts };
    expect(plan(over, { ...SERIES, dates: [on('2027-12-28')] })).toMatchObject({ to: '2028-01-04', also: [] });
  });
  it('a move over the new year takes the nearest year when the year was a guess', () => {
    const series = { ...SERIES, dates: [on('2027-12-28')] };
    expect(plan({ ...moved('2027-12-28', '2027-01-04'), facts: says(['2027-12-28'], {}, true).facts }, series).to).toBe('2028-01-04');
  });
});

describe('the command', () => {
  const send = (s: SaysCancelled, format: string, d = detail('2027-01-12')) => {
    const e = cancelEnvelope(plan(s), event(format), d);
    return e && { target: e.target_id, version: e.expected_version, ...e.command };
  };
  it.each(['recurring', 'course', 'festival'])('%s: the date is cancelled, not the event', (format) => {
    expect(send(says(['2027-01-12']), format)).toEqual({ target: 'o-2027-01-12', version: 3, kind: 'occurrence.cancel', payload: { cancelled: true, reason: 'Other' } });
  });
  it('a one-off: the event is, at its own version', () => {
    expect(send(says(['2027-01-12']), 'one_off')).toEqual({ target: 's1', version: 7, kind: 'series.cancel_one_off', payload: { reason: 'Other' } });
  });
  it.each(['recurring', 'one_off'])('%s: a move is always for the date', (format) => {
    expect(send(moved('2027-01-12', '2027-01-13'), format)).toEqual({ target: 'o-2027-01-12', version: 3, kind: 'occurrence.move_date', payload: { to_date: '2027-01-13', acknowledge_people: true } });
  });
  it('over the clocks change only the day is sent: the server keeps the time on the clock', () => {
    const job = plan(moved('2027-03-27', '2027-04-03'), { ...SERIES, dates: [on('2027-03-27')] });
    expect(cancelEnvelope(job, event('recurring'), detail('2027-03-27'))?.command.payload).toEqual({ to_date: '2027-04-03', acknowledge_people: true });
  });
  it('never for another date than the one named', () => {
    expect(send(says(['2027-01-12']), 'recurring', detail('2027-01-05'))).toBeNull();
    const job = plan(says(['2027-01-12']));
    expect([detail('2027-01-12'), detail('2027-01-13'), detail('2027-01-12', { cancelled: true })].map((d) => stillThere(job, d))).toEqual([true, false, false]);
  });
  it('a festival is never moved, but its date can be cancelled', () => {
    const [m, c] = [plan(moved('2027-01-12', '2027-01-13')), plan(says(['2027-01-12']))];
    expect([festivalStop(m, event('festival')), festivalStop(m, event('one_off', 'f1'))].every(Boolean)).toBe(true);
    expect([festivalStop(m, event('recurring')), festivalStop(c, event('festival'))]).toEqual([null, null]);
  });
});

describe('the counts', () => {
  beforeEach(() => { rpc.mockReset(); });
  it('reads the three counts', async () => {
    rpc.mockResolvedValue({ data: { sold: 0, cancel_emails: 4, move_emails: 3 }, error: null });
    expect(await fetchDatePeople('o1')).toEqual({ sold: 0, cancelEmails: 4, moveEmails: 3 });
    expect(rpc).toHaveBeenCalledWith('flyer_inbox_date_people_v1', { p_occurrence_id: 'o1' });
  });
  it.each<[string, unknown]>([['nothing', null], ['a missing count', { sold: 0, cancel_emails: 1 }], ['text', { sold: '0', cancel_emails: 1, move_emails: 1 }], ['less than none', { sold: -1, cancel_emails: 1, move_emails: 1 }]])('%s is a failed read, never 0', async (_n, data) => {
    rpc.mockResolvedValue({ data, error: null });
    await expect(fetchDatePeople('o1')).rejects.toThrow();
  });
});

describe('a one-off follows the rule of the event page', () => {
  const NOW = new Date('2026-12-31T12:00:00Z');
  const day = (date: string, start: string | null, o: object = {}) => ({ occurrence_date: date, lifecycle_status: 'scheduled', materialised_start_utc: start && `${date}T${start}:00Z`, ...o });
  const stop = (dates: object[], o: object = {}, moving = false) => oneOffStop({ moved: moving } as never, { series: { name: 'Gala', format: 'one_off', lifecycle_status: 'live', ...o }, dates } as never, TODAY, NOW);
  it.each<[string, string | null, RegExp | null]>([
    ['still to come', stop([day('2027-01-12', '19:00')]), null], ['tonight, not started', stop([day(TODAY, '19:00')]), null], ['started', stop([day(TODAY, '11:00')]), /already started/],
    ['today with no time', stop([day(TODAY, null)]), /already started/], ['passed', stop([day('2026-12-30', '19:00')]), /has passed/], ['paused', stop([day('2027-01-12', '19:00')], { lifecycle_status: 'paused' }), /It is hidden/],
    ['ended', stop([day('2027-01-12', '19:00')], { lifecycle_status: 'ended' }), /is not live/], ['no dates', stop([]), /exactly one date/], ['cancelled', stop([day('2027-01-12', '19:00', { lifecycle_status: 'cancelled' })]), /already cancelled/],
    ['a weekly event', stop([], { format: 'recurring' }), null], ['a move', stop([], {}, true), null],
  ])('%s', (_n, said, why) => { if (why) expect(said).toMatch(why); else expect(said).toBeNull(); });
});
