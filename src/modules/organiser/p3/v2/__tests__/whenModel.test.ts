import { describe, expect, it } from 'vitest';
import { comingOff, dateWords, dayLabel, factsOf, isDirty, pickedDates, planOf, ruleDates, shortLabel, startChoices, suggestionOf, switchSteps, type WhenChoices } from '../whenModel';

const TODAY = '2027-01-02'; // a Saturday
const row = (date: string, over: Record<string, unknown> = {}) => ({ id: `o-${date}`, occurrence_date: date, lifecycle_status: 'scheduled', version: 1, tickets_sold: 0, going: 0, guest_list: 0, added_by_hand: false, ...over });
const ws = (rule: unknown, dates: ReturnType<typeof row>[], series: Record<string, unknown> = {}) =>
  ({ series: { id: 'S', name: 'Night', version: 7, format: 'recurring', lifecycle_status: 'live', recurrence_rule: rule, default_start_date: '2026-01-03', removed_dates: [], ...series }, dates, hasMore: false }) as never;
const end = { kind: 'none' };
const weekly = { mode: 'weekly', weekdays: [6], end };
const third = { mode: 'monthly', interval: 1, monthly: { kind: 'nth_weekday', nth: 3, weekday: 6 }, end };
const SATS = ['2027-01-02', '2027-01-09', '2027-01-16', '2027-01-23', '2027-01-30'];
const facts = (...a: Parameters<typeof ws>) => factsOf(ws(...a), TODAY);
const kinds = (p: ReturnType<typeof planOf>) => p?.steps.map((s) => s.command.kind) ?? [];

describe('what the event has now: every stored rule shape on production (survey 2026-12-27)', () => {
  it.each([
    ['weekly, no interval stored', weekly, 'week', null],
    ['weekly, interval 1', { ...weekly, interval: 1 }, 'week', null],
    ['monthly, one week', third, 'month', null],
    ['monthly, two weeks', { mode: 'monthly', interval: 1, monthly: { kind: 'multi_nth_weekday', nths: [1, -1], weekday: 6 }, end }, 'month', null],
    ['no rule', null, 'pick', null],
    ['a stored date list', { mode: 'custom', dates: SATS }, 'pick', null],
    ['every other week', { ...weekly, interval: 2 }, null, 'Every other Saturday'],
    ['weekday except last', { mode: 'monthly', interval: 1, monthly: { kind: 'weekday_except_last', weekday: 4 }, end: { kind: 'after_count', count: 60 } }, null, 'Every Thursday except the last of the month'],
    ['day of the month', { mode: 'monthly', interval: 1, monthly: { kind: 'day_of_month', day: 5 }, end }, null, 'Every month on the 5th'],
  ])('%s', (_n, rule, answer, unusual) => {
    const f = facts(rule, SATS.map((d) => row(d)));
    expect([f.answer, f.unusual]).toEqual([answer, unusual]);
    // nothing touched = nothing sent
    expect(planOf(f, startChoices(f), TODAY)).toBeNull();
    expect(isDirty(f, startChoices(f), TODAY)).toBe(false);
  });
  it('no coming date and no pattern: opens on picked dates, with nothing to save', () => {
    const f = facts(null, [row('2026-12-19')]);
    expect(startChoices(f).ans).toBe('pick');
    expect(planOf(f, startChoices(f), TODAY)).toBeNull();
    expect(f.last).toEqual(['2026-12-19']);
  });
  it('labels', () => { expect([shortLabel('2027-01-16'), dayLabel('2027-01-16')]).toEqual(['Sat 16 Jan', '16 Jan']); });
});

describe('date words for headings and Repeats values', () => {
  const words = (rule: unknown, series: Record<string, unknown> = {}) => dateWords(ws(rule, SATS.map((d) => row(d)), series), TODAY);
  const fifth = { mode: 'monthly', interval: 1, monthly: { kind: 'multi_nth_weekday', nths: [4, 2], weekday: 3 }, end };
  it.each([
    ['week keeps the weekday words', weekly, null],
    ['week with a last date keeps them too', { ...weekly, end: { kind: 'until_date', date: '2027-03-06' } }, null],
    ['month', fifth, { heading: '2nd and 4th Wednesday', value: '2nd and 4th Wednesday of the month' }],
    ['last week of the month', { ...third, monthly: { kind: 'multi_nth_weekday', nths: [-1], weekday: 6 } }, { heading: 'Last Saturday', value: 'Last Saturday of the month' }],
    ['pick', null, { heading: 'All dates', value: 'Dates you pick' }],
    ['unusual', { ...weekly, interval: 2 }, { heading: 'All dates', value: 'Every other Saturday' }],
  ])('%s', (_n, rule, out) => expect(words(rule)).toEqual(out));
  it.each([
    ['one-off', { format: 'one_off' }],
    ['course on a picked list', { format: 'course', recurrence_rule: { mode: 'custom' } }],
    ['course that stops after a count', { format: 'course', recurrence_rule: { ...weekly, end: { kind: 'after_count', count: 8 } } }],
    ['festival', { format: 'festival' }],
    ['ended with no stored rule', { lifecycle_status: 'ended' }],
  ])('%s keeps what it shows today', (_n, series) => expect(words(null, series)).toBeNull());
});

describe('suggestion from old picked dates', () => {
  it.each([
    ['third Saturdays', ['2026-09-19', '2026-10-17', '2026-11-21', '2026-12-19'], { kind: 'month', wd: 6, nths: [2], count: 4 }],
    ['weekly', ['2026-12-05', '2026-12-12', '2026-12-19'], { kind: 'week', wd: 6, nths: [], count: 3 }],
    ['only two', ['2026-12-12', '2026-12-19'], null],
    ['no pattern', ['2026-10-03', '2026-11-14', '2026-12-19'], null],
  ])('%s', (_n, last, out) => expect(suggestionOf(last)).toEqual(out));
  it('fills nothing in by itself: no answer is chosen', () => {
    const f = facts(null, ['2026-10-17', '2026-11-21', '2026-12-19'].map((d) => row(d)));
    expect(startChoices(f).ans).toBeNull();
    expect(planOf(f, startChoices(f), TODAY)).toBeNull();
  });
});

describe('what a save sends', () => {
  const f = facts(weekly, SATS.map((d) => row(d, d === '2027-01-09' ? { tickets_sold: 3 } : {})), { removed_dates: ['2027-02-06', '2026-05-02'] });
  const c = startChoices(f);
  const month: WhenChoices = { ...c, ans: 'month', nths: [2] };
  it('weekly to monthly: one rule command, one reason for the booked dates the preview named', () => {
    const shown = { remove: ['2027-01-23', '2027-01-30'], cancel: ['2027-01-09'] };
    const p = planOf(f, month, TODAY, { shown });
    expect(p?.steps[0].command).toEqual({ kind: 'series.set_recurrence', payload: { mode: 'monthly', interval: 1, monthly: { kind: 'nth_weekday', nth: 3, weekday: 6 }, end } });
    expect([kinds(p), p?.asks]).toEqual([['series.set_recurrence'], ['2027-01-09']]);
    expect(comingOff(f, month, shown)).toEqual(['2027-01-09', '2027-01-23', '2027-01-30']);
  });
  it('weekly to picked: keeps the id of EVERY coming date, then adds the new ones', () => {
    const p = planOf(f, { ...c, ans: 'pick', added: ['2027-03-05'] }, TODAY);
    expect(p?.steps.map((s) => s.command)).toEqual([
      { kind: 'series.stop_repeating', payload: { keep_occurrence_ids: SATS.map((d) => `o-${d}`) } },
      { kind: 'series.add_date', payload: { date: '2027-03-05' } },
    ]);
  });
  it('skip and unskip, weekly: a booked night is cancelled with the reason', () => {
    expect(kinds(planOf(f, { ...c, off: [...c.off, '2027-01-16'] }, TODAY))).toEqual(['series.skip_date']);
    expect(planOf(f, { ...c, off: [] }, TODAY)?.steps.map((s) => s.command)).toEqual([{ kind: 'series.unskip_date', payload: { date: '2027-02-06' } }]);
    const p = planOf(f, { ...c, off: [...c.off, '2027-01-16'] }, TODAY, { refused: ['2027-01-16'], reason: 'Venue closed' });
    expect(p?.steps[0].command).toEqual({ kind: 'occurrence.cancel', payload: { cancelled: true, reason: 'Venue closed' } });
    expect(p?.asks).toEqual(['2027-01-16']);
  });
  it('monthly: a month is skipped the same way', () => {
    const m = facts(third, ['2027-01-16', '2027-02-20', '2027-03-20'].map((d) => row(d)));
    expect(ruleDates(startChoices(m), m, TODAY)).toEqual(['2027-01-16', '2027-02-20', '2027-03-20', '2027-04-17', '2027-05-15', '2027-06-19']);
    expect(planOf(m, { ...startChoices(m), off: ['2027-02-20'] }, TODAY)?.steps[0].command).toEqual({ kind: 'series.skip_date', payload: { occurrence_id: 'o-2027-02-20' } });
  });
  it('a later first night on a running event: the nights before it come off, and the booked one needs a reason', () => {
    const later = { ...c, first: '2027-01-16' };
    expect(comingOff(f, later, null)).toEqual(['2027-01-02', '2027-01-09']);
    expect([kinds(planOf(f, later, TODAY)), planOf(f, later, TODAY)?.asks]).toEqual([['series.skip_date', 'occurrence.cancel'], ['2027-01-09']]);
  });
  it('picked to weekly: only a later first night moves the start date', () => {
    const p = facts(null, [row('2027-01-16')]);
    const w: WhenChoices = { ...startChoices(p), ans: 'week', first: '2027-01-02' };
    expect(switchSteps(p, w, TODAY).map((s) => s.command.kind)).toEqual(['series.set_recurrence']);
    const later = switchSteps(p, { ...w, first: '2027-01-23' }, TODAY);
    expect(later.map((s) => s.command)).toEqual([{ kind: 'series.upsert', payload: { name: 'Night', default_start_date: '2027-01-23' } }, expect.objectContaining({ kind: 'series.set_recurrence' })]);
    expect(comingOff(p, { ...w, first: '2027-01-23' }, { remove: [], cancel: [] })).toEqual([]);
  });
  it('picked dates: a cancelled one is not listed, a date it already has is not sent again', () => {
    const p = facts(null, [row('2027-01-16'), row('2027-01-23', { lifecycle_status: 'cancelled' })]);
    const x = { ...startChoices(p), added: ['2027-01-16', '2027-02-13'] };
    expect(pickedDates(p, x)).toEqual(['2027-01-16', '2027-02-13']);
    expect(planOf(p, x, TODAY)?.steps.map((s) => s.command)).toEqual([{ kind: 'series.add_date', payload: { date: '2027-02-13' } }]);
  });
  it('month with no week chosen: not saved, but leaving warns', () => {
    const x = { ...c, ans: 'month' as const, nths: [] };
    expect(planOf(f, x, TODAY)).toBeNull();
    expect(isDirty(f, x, TODAY)).toBe(true);
  });
});
