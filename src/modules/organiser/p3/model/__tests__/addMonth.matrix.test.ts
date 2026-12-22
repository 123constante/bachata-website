import { describe, expect, it } from 'vitest';
import {
  BLOCK_MAX, MONTH_COPY, blockDates, classNumbers, defaultCount, defaultFirstDate, monthAccess, monthFailure, monthPreview, monthProblem, usualTime,
} from '../addMonth';
import { DATE_WHY } from '../dates';
import { repeatAccess, repeatPlan, blankDraft } from '../repeat';

const TODAY = '2026-12-22';
const d = (occurrence_date: string, lifecycle_status = 'scheduled', block_no: number | null = null) =>
  ({ id: `o-${occurrence_date}`, occurrence_date, lifecycle_status, block_no });

describe('preview', () => {
  it('weekly from the first date, year shown past 31 December, skips dropped and renumbered', () => {
    expect(monthPreview({ first: '2026-12-30', count: 2, skip: [] }, TODAY).map((r) => r.label)).toEqual([
      'Class 1 of 2 \u00b7 Wednesday 30 December',
      'Class 2 of 2 \u00b7 Wednesday 6 January 2027',
    ]);
    expect(monthPreview({ first: '2026-12-30', count: 3, skip: ['2027-01-06'] }, TODAY).map((r) => r.date)).toEqual(['2026-12-30', '2027-01-13']);
  });
  it('a DST week keeps the weekday (calendar keys, never clock maths)', () => {
    expect(blockDates('2027-03-24', 3)).toEqual(['2027-03-24', '2027-03-31', '2027-04-07']);
    expect(blockDates('2026-10-21', 2)).toEqual(['2026-10-21', '2026-10-28']);
  });
  it('a 16-class block lists 16; never more', () => {
    expect(blockDates('2027-01-06', 16)).toHaveLength(16);
    expect(blockDates('2027-01-06', 40)).toHaveLength(BLOCK_MAX);
  });
});

describe('defaults', () => {
  const CASES: Array<[string, ReturnType<typeof d>[], string]> = [
    ['mid-block: a week after the last class', [d('2026-12-16'), d('2027-01-06')], '2027-01-13'],
    ['cancelled last class is not the last class', [d('2026-12-23'), d('2026-12-30', 'cancelled')], '2026-12-30'],
    ['all classes done long ago: same weekday on or after today', [d('2026-11-04')], '2026-12-23'],
    ['done, last weekday is today', [d('2026-11-03')], '2026-12-22'],
    ['year boundary', [d('2026-12-26')], '2027-01-02'],
    ['zero dates: today', [], TODAY],
  ];
  it.each(CASES)('%s', (_n, dates, want) => expect(defaultFirstDate(dates, TODAY)).toBe(want));
  it.each([[8, 8], [16, 16], [20, 16], [0, 1], [null, 4]] as const)('count %s -> %s', (total, want) => expect(defaultCount(total)).toBe(want));
});

describe('refusals before sending', () => {
  const taken = new Set(['2027-01-13']);
  const CASES: Array<[string, { first: string; count: number; skip: string[] }, string | null, string | undefined]> = [
    ['past first date', { first: '2026-12-21', count: 4, skip: [] }, 'Monday 21 December has passed. Pick today or later.', undefined],
    ['over the cap', { first: '2027-01-06', count: 17, skip: [] }, MONTH_COPY.cap16, undefined],
    ['date taken', { first: '2027-01-06', count: 4, skip: [] }, 'Wednesday 13 January 2027 already has a date.', '2027-01-13'],
    ['taken but skipped', { first: '2027-01-06', count: 4, skip: ['2027-01-13'] }, null, undefined],
    ['every date skipped', { first: '2027-01-06', count: 1, skip: ['2027-01-06'] }, MONTH_COPY.nothingLeft, undefined],
    ['ok', { first: '2027-01-20', count: 4, skip: [] }, null, undefined],
  ];
  it.each(CASES)('%s', (_n, draft, text, skipDate) => {
    const p = monthProblem(draft, TODAY, taken);
    expect(p?.text ?? null).toBe(text);
    expect(p?.skipDate).toBe(skipDate);
  });
});

describe('access by lifecycle', () => {
  it.each([
    ['live', true, null], ['paused', false, MONTH_COPY.paused], ['ended', false, MONTH_COPY.ended], ['archived', false, MONTH_COPY.ended], ['draft', false, MONTH_COPY.notLive],
  ] as const)('%s', (life, can, why) => expect(monthAccess(life)).toEqual({ can, why }));
  it('the ended copy is the live FINISHED wording, for a course', () => {
    expect(MONTH_COPY.ended).toBe('This course has finished, so its dates can\u2019t change here. Ask the Bachata Calendar team.');
  });
});

describe('server refusals in the sheet\u2019s words', () => {
  const err = (message: string, code = 'P0001') => ({ message, code });
  const CASES: Array<[string, unknown, string, string]> = [
    ['date_taken', err('date_taken: 2027-01-13'), 'taken', 'Wednesday 13 January 2027 already has a date.'],
    ['date_removed', err('date_removed: 2027-01-13'), 'taken', 'Wednesday 13 January 2027 already has a date.'],
    ['paused', err('invalid_transition: paused'), 'closed', MONTH_COPY.paused],
    ['ended', err('invalid_transition: ended'), 'closed', MONTH_COPY.ended],
    ['archived', err('invalid_transition: archived'), 'closed', MONTH_COPY.ended],
    ['version_conflict', err('version_conflict: expected 7, found 8'), 'conflict', MONTH_COPY.conflict],
    ['offline', new TypeError('Failed to fetch'), 'offline', MONTH_COPY.offline],
    ['signed out', err('permission_denied: authentication_required'), 'signedOut', MONTH_COPY.signedOut],
    ['date_cap', err('invalid_transition: date_cap: the block would add 2 instead of 4'), 'other', DATE_WHY.cap],
    ['count_over_cap', err('invalid_payload: count_over_cap: a block is 1 to 16 dates (got 17)'), 'other', MONTH_COPY.cap16],
    ['anon call: 42501 permission denied', err('permission denied for function owner_add_next_block_v1', '42501'), 'signedOut', MONTH_COPY.signedOut],
    ['date_taken that also reads as a version conflict', err('version_conflict: date_taken: 2027-01-13'), 'taken', 'Wednesday 13 January 2027 already has a date.'],
    ['first_date_past (stale clock)', err('invalid_payload: first_date_past: the first date must be today (2026-12-22) or later'), 'other', MONTH_COPY.pastServer],
    ['not_a_course', err('invalid_transition: not_a_course'), 'other', MONTH_COPY.notCourse],
  ];
  it.each(CASES)('%s', (_n, e, kind, text) => {
    const f = monthFailure(e, TODAY);
    expect(f.kind).toBe(kind);
    expect(f.text).toBe(text);
  });
  it('a taken refusal carries its first date, so the sheet offers Skip this date for it', () => {
    expect(monthFailure(err('version_conflict: date_taken: 2027-01-13, 2027-01-20'), TODAY)).toMatchObject({ kind: 'taken', date: '2027-01-13' });
  });
  it('the new lines point at no control', () => {
    expect(MONTH_COPY.notCourse).toBe('This is not a course, so it cannot have a next month.');
    expect(MONTH_COPY.pastServer).not.toMatch(/tap|button/i);
  });
});

describe('Class n of N inside a block', () => {
  it('numbers per block; a cancelled class and a break are not classes; null = block 1', () => {
    const dates = [d('2026-11-04'), d('2026-11-11', 'cancelled'), d('2026-11-18'), d('2026-11-25'),
      d('2027-01-06', 'scheduled', 2), d('2027-01-13', 'scheduled', 2), d('2027-01-20', 'scheduled', 2)];
    const m = classNumbers(dates, ['2026-11-25']);
    expect(m.get('o-2026-11-04')).toEqual({ n: 1, of: 2 });
    expect(m.get('o-2026-11-18')).toEqual({ n: 2, of: 2 });
    expect(m.has('o-2026-11-11')).toBe(false);
    expect(m.has('o-2026-11-25')).toBe(false);
    expect(m.get('o-2027-01-13')).toEqual({ n: 2, of: 3 });
  });
  it('two courses in one family number apart (each read is one series)', () => {
    const a = classNumbers([d('2027-01-06'), d('2027-01-13')], []);
    const b = classNumbers([d('2027-01-07')], []);
    expect([a.get('o-2027-01-13'), b.get('o-2027-01-07')]).toEqual([{ n: 2, of: 2 }, { n: 1, of: 1 }]);
  });
});

it('usual time words', () => {
  expect(usualTime({ start: '19:00', end: '20:30' })).toBe('7pm to 8:30pm');
  expect(usualTime({ start: null, end: null })).toBeNull();
  expect(MONTH_COPY.intro(null)).toBe('Classes repeat weekly, like this month. Pick the first date and how many. Dancers see nothing until you tap Add.');
});

describe('Repeat stays shut for a course', () => {
  it.each([
    ['custom rule', { mode: 'custom', dates: [] }],
    ['weekly rule', { mode: 'weekly', weekdays: [3], interval: 1, end: { kind: 'after_count', count: 8 } }],
    ['no rule', null],
  ])('a course with a %s can never send the weekly Repeat save', (_n, rule) => {
    const access = repeatAccess({ format: 'course', lifecycle: 'live', rule });
    expect(access.mode).not.toBe('edit');
    const changed = { ...blankDraft(3), weekdays: [3, 5] };
    expect(repeatPlan(access, blankDraft(3), changed, TODAY)).toEqual([]);
  });
});
