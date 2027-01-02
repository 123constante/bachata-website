import { describe, expect, it } from 'vitest';
import { parseEventWorkspace } from '@/modules/organiser/events/eventModel';
import { item, occ, program, weekly, wsRaw } from '@/modules/organiser/p3/screens/__tests__/wsFixtures';
import { dateEntries, emptyDatesCopy } from '@/modules/organiser/p3/data/dates';
import { courseBooking, courseBookingOf, runClassCount, type CourseBookingInput } from '@/modules/event-page/bento/blocks/courseBooking';
import { blankCourse, type CourseMake } from '../courseMake';
import { coursePreviewSnapshot } from '../coursePreview';
import { TEACH, againFoot, againPayload, againRefusal, courseOnNow, freshAgain, lastClass, mayTeach, overCap, runOnNow, dropTeamPrice } from './teachAgain';

const TODAY = '2026-10-25';
const NOW = { today: TODAY, minutes: 720 };
const ID = '00000000-0000-4000-9200-000000000010';
const PROG = program([item('c', 'class', 'Week by week', '19:30', '20:30', [['Ana Example', 'teaching']])]);
const RUN = weekly('2026-10-07', 8);
const ws = (series: Record<string, unknown> = {}, dates: unknown[] = RUN.map((d) => occ(d))) =>
  parseEventWorkspace(wsRaw({ name: 'Example course', format: 'course', category: 'class', recurrence_rule: { mode: 'weekly', weekdays: [3], interval: 1, end: { kind: 'none' } }, ...series }, PROG, dates));
const make = (p: Partial<CourseMake>): CourseMake => ({ ...blankCourse(), rule: 'sign_up_first', name: 'x', start: '19:30', end: '20:30', first: '2026-12-01', count: 3, pattern: 'week', ...p });

describe('what is sent', () => {
  it.each([
    ['weekly', make({}), { classes: 3, pattern: 'weekly', first_date: '2026-12-01', skip_dates: [] }],
    ['weekly with a skip', make({ skipped: ['2026-12-08', '2027-05-01'] }), { classes: 3, pattern: 'weekly', first_date: '2026-12-01', skip_dates: ['2026-12-08'] }],
    ['fortnightly', make({ pattern: 'fortnight' }), { classes: 3, pattern: 'fortnightly', first_date: '2026-12-01', skip_dates: [] }],
    ['fortnightly with a skip', make({ pattern: 'fortnight', skipped: ['2026-12-15'] }), { classes: 3, pattern: 'fortnightly', first_date: '2026-12-01', skip_dates: ['2026-12-15'] }],
    ['monthly', make({ pattern: 'month' }), { classes: 3, pattern: 'monthly', first_date: '2026-12-01', skip_dates: [] }],
    ['monthly with a skip', make({ pattern: 'month', skipped: ['2027-01-05'] }), { classes: 3, pattern: 'monthly', first_date: '2026-12-01', skip_dates: ['2027-01-05'] }],
    ['picked, old skips ignored', make({ pattern: 'picked', picked: ['2026-12-09', '2026-12-02'], skipped: ['2026-12-08'] }), { classes: 2, pattern: 'picked', first_date: '2026-12-02', dates: ['2026-12-02', '2026-12-09'], skip_dates: [] }],
  ])('%s, both prices empty: no price key', (_n, c, want) => {
    expect(againPayload(c, ID, NOW, null)).toEqual(want);
  });
  it('a typed price keeps the stored entries without a kind; no price sends no key', () => {
    const extra = { id: '22222222-2222-4222-8222-222222222222', name: 'Couple', price: 150, currency: 'GBP' };
    const stored = [{ id: '11111111-1111-4111-8111-111111111111', name: 'Whole course', price: 80, currency: 'GBP', kind: 'course' }, extra];
    expect(againPayload(make({ price: '85' }), ID, NOW, stored).default_passes).toEqual([expect.objectContaining({ kind: 'course', price: 85 }), extra]);
    expect(againPayload(make({}), ID, NOW, stored)).not.toHaveProperty('default_passes');
  });
  it('a list the team set up is never replaced by a typed price', () => {
    for (const stored of [[{ id: 'early', name: 'Early', price: 60 }], [{ id: '11111111-1111-4111-8111-111111111111', name: 'Whole course', price: 80, currency: 'GBP', kind: 'course', note: 'x' }]]) {
      expect(againPayload(make({ price: '85' }), ID, NOW, stored)).not.toHaveProperty('default_passes');
    }
  });
  it('a draft price is dropped on a team list, kept otherwise', () => {
    const draft = make({ price: '85', onePrice: '12' });
    expect(dropTeamPrice(draft, [{ id: 'early', name: 'Early', price: 60 }])).toMatchObject({ price: '', onePrice: '' });
    expect(dropTeamPrice(draft, null)).toMatchObject({ price: '85', onePrice: '12' });
  });
  it('course price only, then both; one class first; a free course sends none', () => {
    expect(againPayload(make({ price: '85' }), ID, NOW, null).default_passes).toMatchObject([{ kind: 'course', name: 'Whole course', price: 85 }]);
    expect(againPayload(make({ price: '85', onePrice: '12.50' }), ID, NOW, null).default_passes).toMatchObject([{ kind: 'one_class', price: 12.5 }, { kind: 'course', price: 85 }]);
    expect(againPayload(make({ price: '85', pay: ['free'] }), ID, NOW, null)).not.toHaveProperty('default_passes');
    expect(againPayload(make({ onePrice: '12' }), ID, NOW, null)).not.toHaveProperty('default_passes');
  });
});

describe('what a refusal means', () => {
  const at = (message: string, pattern: CourseMake['pattern'] = 'week') => againRefusal({ message, code: 'P0001' }, pattern);
  it.each([
    'classes_required', 'classes_out_of_range', 'bad_pattern', 'bad_date', 'first_date_required', 'first_date_mismatch', 'dates_count_mismatch',
    'bad_dates', 'bad_skip_dates', 'too_many_skips', 'past_date', 'first_class_started', 'dates_too_far', 'dates_not_after_last',
  ])('%s opens the dates', (code) => {
    const r = at(`invalid_payload: ${code}: SERVER TEXT`);
    expect(r).toMatchObject({ kind: 'say', at: 'dates' });
    expect(JSON.stringify(r)).not.toMatch(/SERVER TEXT/);
    expect(r.kind === 'say' && r.words).not.toBe(TEACH.failed);
  });
  it('the ones with drawn or set words', () => {
    expect(at('invalid_payload: dates_not_after_last: x')).toMatchObject({ words: 'Pick a later date.', field: 'cm-first' });
    expect(at('invalid_payload: dates_not_after_last: x', 'picked')).toMatchObject({ field: 'cm-add' });
    expect(at('invalid_payload: bad_prices: x')).toMatchObject({ at: 'price', field: 'cm-price' });
    expect(at('invalid_transition: course_paused: x')).toMatchObject({ at: 'look', words: 'Restart the course first.' });
    expect(at('invalid_transition: date_cap: x')).toMatchObject({ at: 'dates', words: TEACH.cap });
    expect(at('onboarding_incomplete: x')).toEqual({ kind: 'profile' });
    for (const m of ['permission denied for function organiser_teach_course_again_v1', 'authentication_required', 'permission_denied: authentication_required']) expect(at(m)).toEqual({ kind: 'signedout' });
  });
  it.each(['permission_denied: caller does not own series x', 'invalid_transition: not_a_course', 'invalid_transition: course_is_draft: x', 'invalid_transition: course_not_live: x', 'daily_limit: x', 'publish_blocked: x'])('%s has its own words', (m) => {
    const r = at(m);
    expect(r).toMatchObject({ kind: 'say', at: 'look' });
    expect(r.kind === 'say' && r.words).not.toBe(TEACH.failed);
  });
  it('anything else, and no answer', () => {
    expect(at('course_save_failed: x')).toEqual({ kind: 'say', at: 'look', words: 'Could not save. Nothing changed. What you typed is kept.' });
    expect(againRefusal(null, null)).toMatchObject({ words: TEACH.failed });
    // it may have been saved, so never "Nothing changed"
    expect(againRefusal(new TypeError('Failed to fetch'), 'week')).toMatchObject({ words: TEACH.lost });
    expect(againRefusal(new Error('timeout'), 'week')).toMatchObject({ words: TEACH.lost });
  });
});

describe('the button', () => {
  const on = { button: true };
  it.each([
    ['live', ws(), on],
    ['ended', ws({ lifecycle_status: 'ended' }, weekly('2026-08-04', 8).map((d) => occ(d))), on],
    ['live, every class past', ws({}, weekly('2026-08-04', 8).map((d) => occ(d))), on],
    ['paused', ws({ lifecycle_status: 'paused' }), { button: true, off: true, why: 'Restart the course first.' }],
    ['draft', ws({ lifecycle_status: 'draft' }), { button: true, off: true, why: 'Put the course live first.' }],
    ['30 coming', ws({}, weekly('2026-10-28', 30).map((d) => occ(d))), { button: true, off: true, why: 'This course already has 30 dates coming. Add new dates when some have passed.' }],
    ['new dates set up', ws({}, [...RUN.map((d) => occ(d)), ...weekly('2026-12-09', 8).map((d) => occ(d, 'scheduled', { block_no: 2 }))]), { why: 'New dates start Wed 9 Dec. They are set up.' }],
    ['the second run has started', ws({}, [...weekly('2026-08-04', 8).map((d) => occ(d)), ...RUN.map((d) => occ(d, 'scheduled', { block_no: 2 }))]), on],
  ])('%s', (_n, w, want) => {
    expect(againFoot(w, TODAY, true)).toEqual(want);
    expect(againFoot(w, TODAY, false)).toEqual({});
  });
  it('owner and manager only', () => {
    expect([mayTeach({ role: 'owner' }), mayTeach({ role: 'manager' }), mayTeach({ role: 'helper' }), mayTeach(undefined)]).toEqual([true, true, false, false]);
  });
  it('30 coming dates: the new classes count on top of the ones there', () => {
    const w = ws({}, weekly('2026-10-28', 20).map((d) => occ(d)));
    expect(overCap(w, make({ first: '2027-04-01', count: 10 }), TODAY)).toBe(false);
    expect(overCap(w, make({ first: '2027-04-01', count: 11 }), TODAY)).toBe(true);
  });
});

describe('reading the course', () => {
  const cancelled = [...RUN.slice(0, 7).map((d) => occ(d)), occ(RUN[7], 'cancelled')];
  const both = [...cancelled, ...weekly('2026-12-09', 3).map((d) => occ(d, 'scheduled', { block_no: 2 }))];
  it('a cancelled class keeps its mark beside the new run, and both runs count on their own', () => {
    const rows = dateEntries(ws({}, both), TODAY);
    const row = rows.find((r) => r.date === RUN[7]);
    expect(row?.facts.state).toBe('cancelled');
    expect(row?.tags).toEqual(['Cancelled']);
    expect(rows.filter((r) => r.date >= '2026-12-09').map((r) => r.tags[0])).toEqual(['Class 1 of 3', 'Class 2 of 3', 'Class 3 of 3']);
    expect(rows.find((r) => r.date === RUN[6])?.tags).toEqual(['Class 7 of 7']);
  });
  it('the last class counts a cancelled one (the server does); the run on now does not', () => {
    expect(lastClass(ws({}, cancelled))).toBe(RUN[7]);
    expect(runOnNow(ws({}, both), TODAY)).toEqual({ dates: RUN.slice(0, 7), going: true });
  });
  it('carried over, with dates and price empty', () => {
    const on = courseOnNow(ws({ passes: [{ id: 'a', name: 'Whole course', price: 80, currency: 'GBP', kind: 'course' }] }), TODAY);
    expect(on).toMatchObject({ price: '80', start: '19:30', end: '20:30', count: 8 });
    expect(freshAgain(on)).toMatchObject({ start: '19:30', end: '20:30', count: 8, pattern: null, first: '', price: '', onePrice: '' });
    expect(freshAgain(courseOnNow(ws({}, [occ('2026-10-28')]), TODAY)).count).toBe(2);
  });
  it('an empty list names only a button that is on screen', () => {
    const past = ws({ lifecycle_status: 'ended' }, [occ('2026-08-04')]);
    expect(emptyDatesCopy(past, TODAY, 'coming', true)).toMatch(/Teach this course again/);
    expect(emptyDatesCopy(past, TODAY, 'coming')).toBe('No dates coming up.');
  });
});

describe('the public page while two runs are on it', () => {
  const base: CourseBookingInput = { coursePrice: 85, oneClassPrice: null, late: 'no', upTo: 0, upToDate: null, classCount: 8, nextClass: 6, hasLink: false, dropIn: false, nextRunDate: 'Tue 26 Jan' };
  it('joining closed for this run no longer closes the bar', () => {
    expect(courseBooking(base)).toMatchObject({ nextCourse: { date: 'Tue 26 Jan', price: '85' }, bar: { words: 'Book with the organiser first.' } });
    expect(courseBooking({ ...base, hasLink: true }).bar).toEqual({ kind: 'link', label: 'BOOK WITH THE ORGANISER' });
    expect(courseBooking({ ...base, hasLink: true, oneClassPrice: 12 }).bar).toEqual({ kind: 'link', label: 'BOOK ONE CLASS' });
    expect(courseBooking({ ...base, coursePrice: null, oneClassPrice: 12 }).nextCourse).toEqual({ date: 'Tue 26 Jan', price: '' });
  });
  it('the real page: the box, the numbers and the heading follow the run on now', () => {
    const { snapshot } = coursePreviewSnapshot(make({ first: '2026-10-07', count: 8, price: '85', late: 'no' }), { id: 'o', name: 'x', avatar_url: null }, null, NOW, weekly('2026-12-09', 10));
    expect(snapshot && runClassCount(snapshot)).toBe(8);
    expect(snapshot && courseBookingOf(snapshot, { hasLink: false, ownTicketsLive: false })).toMatchObject({ nextCourse: { date: 'Wed 9 Dec', price: '85' }, prices: [{ note: '8 classes' }], join: { open: false }, bar: { words: 'Book with the organiser first.' } });
  });
  it('one run only: as before', () => {
    const one = courseBooking({ ...base, nextRunDate: null });
    expect(one).not.toHaveProperty('nextCourse');
    expect(one.bar).toEqual({ kind: 'words', words: 'Joining has closed for this course.' });
  });
});
