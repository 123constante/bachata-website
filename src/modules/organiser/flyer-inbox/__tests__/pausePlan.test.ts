import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn() } }));
import { canOpen, stageOf } from '../cardData';
import { toRow, type InboxCard } from '../inboxApi';
import type { MatchDate, MatchSeries } from '../match';
import { backOnPassed, monthWord, nightWords, pauseEnvelope, pauseStop, planOff } from '../pausePlan';

const TODAY = '2026-12-31', NOW = new Date('2026-12-31T12:00:00Z');
const on = (date: string, o: Partial<MatchDate> = {}): MatchDate => ({ occurrence_id: `o-${date}`, date, start: '20:00', end: '23:00', cancelled: false, venue_name: 'Hall', city: null, own_cover_url: null, ...o });
const FRIDAYS = ['2027-01-08', '2027-01-15', '2027-01-22', '2027-01-29', '2027-02-05'];
const series = (dates: MatchDate[] = FRIDAYS.map((d) => on(d)), o: Partial<MatchSeries> = {}): MatchSeries => ({ series_id: 's1', name: 'Friday Fusion', status: 'live', organisers: [], venue_name: 'Hall', city: null, dates, ...o });
const off = (until: string, s = series(), guessed = false, today = TODAY) => planOff(until, guessed, s, today);
const days = (until: string, s = series()) => off(until, s).nights.map((d) => d.date);

describe('which nights are off, and what stops it', () => {
  it('the nights before the back-on day, never that day, a cancelled one or a passed one', () => {
    expect(days('2027-02-05')).toEqual(FRIDAYS.slice(0, 4));
    expect(days('2027-02-05', series([on('2026-12-30'), on(TODAY), on('2027-01-08', { cancelled: true }), on('2027-02-05')]))).toEqual([TODAY]);
  });
  it('no date before then, or none at all: it can still be paused', () => {
    expect(off('2027-01-02')).toMatchObject({ nights: [], stop: null });
    expect(off('2027-02-05', series([]))).toMatchObject({ nights: [], stop: null });
  });
  it('120 dates are all counted', () => expect(days('2027-12-31', series(Array.from({ length: 120 }, (_, i) => on(new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10)))))).toHaveLength(120));
  it.each<[string, string, boolean, RegExp | null]>([
    ['tomorrow', '2027-01-01', false, null], ['today', TODAY, false, /That is today/], ['yesterday', '2026-12-30', false, /has passed/], ['yesterday, a guessed year', '2026-12-30', true, /has passed/],
    ['365 days on', '2027-12-31', false, null], ['366 days on', '2028-01-01', false, /Sat 1 Jan 2028 is more than a year away/],
  ])('back on %s', (_n, until, guessed, stop) => {
    const job = off(until, series(), guessed);
    if (stop) { expect(job.stop).toMatch(stop); expect(pauseEnvelope(job, { id: 's1', version: 7 })).toBeNull(); } else expect(job.stop).toBeNull();
  });
  it('a guessed year far behind is next year', () => expect([off('2026-02-05', series(), true).backOn, off('2026-02-05').stop]).toEqual(['2027-02-05', expect.stringMatching(/has passed/)]));
  it('the week the clocks change loses and gains no night', () => {
    const s = series([on('2027-03-27'), on('2027-03-28'), on('2027-03-29')]);
    expect(planOff('2027-03-29', false, s, '2027-03-27').nights.map((d) => d.date)).toEqual(['2027-03-27', '2027-03-28']);
    expect(backOnPassed(off('2027-03-29', s), '2027-03-28')).toBe(false);
    expect(backOnPassed(off('2027-03-29', s), '2027-03-29')).toBe(true);
  });
  it.each<[string, object, string | null, RegExp | null]>([
    ['live and weekly', {}, null, null], ['dates picked by hand', { recurrence_rule: null }, null, null],
    ['paused', { lifecycle_status: 'paused' }, null, /already paused\.$/], ['paused until a day', { lifecycle_status: 'paused' }, '2027-03-05', /already paused until Fri 5 Mar\./],
    ['ended', { lifecycle_status: 'ended' }, null, /has ended/], ['hidden', { lifecycle_status: 'archived' }, null, /is not live/], ['draft', { lifecycle_status: 'draft' }, null, /is not live/],
    ['one-off', { format: 'one_off' }, null, /one date only/], ['festival', { format: 'festival' }, null, /is a festival/], ['inside a festival', { festival_id: 'f' }, null, /is a festival/], ['course', { format: 'course' }, null, /is a course/], ['no format', { format: null }, null, /cannot be paused/],
  ])('the event is %s', (_n, o, backOn, why) => {
    const said = pauseStop({ series: { name: 'Friday Fusion', format: 'recurring', festival_id: null, lifecycle_status: 'live', ...o }, backOn } as never, TODAY);
    if (why) expect(said).toMatch(why); else expect(said).toBeNull();
  });
  it('one command, on the event, at the version read', () =>
    expect(pauseEnvelope(off('2027-02-05'), { id: 's1', version: 7 })).toMatchObject({ target_id: 's1', expected_version: 7, command: { kind: 'series.set_lifecycle', payload: { to: 'paused', back_on: '2027-02-05' } } }));
});

describe('the words', () => {
  it.each<[string, string[], string]>([
    ['as drawn', FRIDAYS.slice(0, 4), 'Fri 8, 15, 22 and 29 Jan'], ['one', ['2027-01-08'], 'Fri 8 Jan'], ['none', [], ''],
    ['over two months', FRIDAYS, 'Fri 8, 15, 22 and 29 Jan, Fri 5 Feb'], ['two weekdays', ['2027-01-08', '2027-01-09'], 'Fri 8 Jan, Sat 9 Jan'],
    ['the same day twice', ['2027-01-08', '2027-01-08'], 'Fri 8 Jan'], ['far off, with the year', ['2027-12-03', '2027-12-10'], 'Fri 3 and 10 Dec 2027'],
  ])('%s', (_n, dates, want) => expect(nightWords(dates, TODAY)).toBe(want));
  it('the month', () => expect([monthWord('2027-02-05', TODAY), monthWord('2027-12-03', TODAY)]).toEqual(['February', 'December 2027']));
});

const card = (e: object, o: Partial<InboxCard> = {}, more: object[] = []): InboxCard => ({
  id: 'c', status: 'ready', image_paths: ['p'], words: null, read: { events: [{ kind: 'weekly', title: 'Friday Fusion', venue_name: 'Hall', dates: [], pause_until: '2027-02-05', ...e }, ...more] }, picked: {}, version: 1, created_at: '2026-12-31T09:00:00Z', updated_at: '', ...o,
});
describe('the card and its row', () => {
  it.each<[string, InboxCard, string, boolean]>([
    ['weekly', card({}), 'off', true], ['the kind says paused', card({ kind: 'paused' }), 'off', true], ['words only', card({}, { image_paths: [], words: 'Off until Feb' }), 'off', true],
    ['it lists the nights that are off', card({ dates: ['2027-01-08', '2027-01-15'].map((d) => ({ date_start: d, year_printed: true })) }), 'off', true],
    ['paused with no day', card({ kind: 'paused', pause_until: null }), 'later', false], ['a day that is not one', card({ kind: 'paused', pause_until: '2027-02-31' }), 'later', false],
    ['nothing about a pause', card({ pause_until: null }), 'event', true], ['cancelled wins', card({ kind: 'cancelled' }), 'cancel', true],
    ['no such event: asked', card({ title: 'Zumba Aqua', venue_name: 'Pool' }), 'ask', true],
    ['two events: asked which', card({}, {}, [{ kind: 'weekly', title: 'Other', dates: [] }]), 'several', true],
    ['two events, this one picked', card({}, { picked: { ev: 0 } }, [{ kind: 'weekly', title: 'Other', dates: [] }]), 'off', true],
    ['done', card({}, { status: 'done' }), 'done', true],
  ])('%s', (_n, c, want, opens) => {
    expect([stageOf(c, [series()], { k: {} }, NOW).s, canOpen(c, [series()], NOW)]).toEqual([want, opens]);
  });
  it('an event picked by hand lists its own nights', () => {
    const other = series([on('2027-01-10')], { series_id: 's2', name: 'Sunday Social' });
    const s = stageOf(card({}), [series(), other], { k: {}, series: 's2' }, NOW);
    expect(s.s === 'off' && s.off.nights.map((d) => d.date)).toEqual(['2027-01-10']);
  });
  it('the row', () => expect(toRow(card({}), [series()], NOW)).toMatchObject({ name: 'Friday Fusion', what: 'Flyer says off until Fri 5 Feb', tone: 'red', passed: false }));
});
