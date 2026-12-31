import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn() } }));
import { addKey, addRequest, canTakeDate, dayPassed, hasWords } from '../addDatePlan';
import { newerFor, stageOf, type Draft } from '../cardData';
import type { InboxCard } from '../inboxApi';
import type { MatchDate, MatchSeries } from '../match';

const NOW = new Date('2026-12-31T12:00:00Z'), TODAY = '2026-12-31';
const on = (date: string, o: Partial<MatchDate> = {}): MatchDate => ({ occurrence_id: `o-${date}`, date, start: '20:00', end: null, cancelled: false, venue_name: 'Hall', city: null, own_cover_url: null, ...o });
const HARBOUR: MatchSeries = { series_id: 's1', name: 'Harbour Party', status: 'live', organisers: [], venue_name: 'Hall', city: null, dates: [on('2027-01-23')] };
const dates = (...d: string[]) => ({ dates: d.map((x) => ({ date_start: x, year_printed: true })) });
const card = (e: object = {}, o: Partial<InboxCard> = {}): InboxCard => ({
  id: 'c1', status: 'ready', image_paths: ['p'], words: null, read: { events: [{ kind: 'one_off', title: 'Harbour Party', venue_name: 'Hall', ...dates('2027-02-20'), ...e }] }, picked: {}, version: 1, created_at: '2026-12-31T09:00:00Z', updated_at: '', ...o,
});
const missing = (c: InboxCard, s = HARBOUR, d: Draft = { k: {} }) => { const at = stageOf(c, [s], d, NOW); return at.s === 'event' ? at.about.missing : at.s; };

describe('a day the calendar does not have', () => {
  it.each<[string, InboxCard, MatchSeries, string | null]>([
    ['as drawn', card(), HARBOUR, '2027-02-20'],
    ['no coming date at all', card(), { ...HARBOUR, dates: [] }, '2027-02-20'],
    ['today', card(dates(TODAY)), HARBOUR, TODAY],
    ['a far day', card(dates('2029-04-06')), HARBOUR, '2029-04-06'],
    ['it is on', card(), { ...HARBOUR, dates: [on('2027-02-20')] }, null],
    ['it is there but cancelled', card(), { ...HARBOUR, dates: [on('2027-02-20', { cancelled: true })] }, null],
    ['yesterday', card(dates('2026-12-30')), HARBOUR, null],
    ['a weekly flyer', card({ kind: 'weekly' }), HARBOUR, null],
    ['two days', card(dates('2027-02-20', '2027-02-21')), HARBOUR, 'later'],
    ['a run of days', card({ dates: [{ date_start: '2027-02-20', date_end: '2027-02-22', year_printed: true }] }), HARBOUR, null],
    ['one day that ends the same day', card({ dates: [{ date_start: '2027-02-20', date_end: '2027-02-20', year_printed: true }] }), HARBOUR, '2027-02-20'],
    ['no picture', card({}, { image_paths: [], words: 'x' }), HARBOUR, null],
    ['no day', card({ dates: [] }), HARBOUR, null],
    ['a guessed year, on next year', card({ dates: [{ date_start: '2026-02-20' }] }), HARBOUR, '2027-02-20'],
  ])('%s', (_n, c, s, want) => expect(missing(c, s, { k: {}, series: 's1' })).toBe(want));

  it('there because this card asked for it: still this card; asked for another day or event: not', () => {
    const there = { ...HARBOUR, dates: [on('2027-02-20')] };
    const with_ = (series: string, date: string) => missing(card(), there, { k: {}, series: 's1', adding: { series, date } });
    expect([with_('s1', '2027-02-20'), with_('s2', '2027-02-20'), with_('s1', '2027-02-21')]).toEqual(['2027-02-20', null, null]);
  });
  it.each<[string, object, boolean]>([
    ['weekly', {}, true], ['dates picked by hand', { recurrence_rule: null }, true], ['one-off', { format: 'one_off' }, false], ['course', { format: 'course' }, false], ['festival', { format: 'festival' }, false],
    ['inside a festival', { festival_id: 'f' }, false], ['ended', { lifecycle_status: 'ended' }, false], ['paused', { lifecycle_status: 'paused' }, false], ['no format', { format: null }, false],
  ])('may take a date: %s', (_n, o, want) => expect(canTakeDate({ format: 'recurring', festival_id: null, lifecycle_status: 'live', ...o })).toBe(want));
  it('midnight, London', () => {
    expect(dayPassed('2027-03-28', new Date('2027-03-28T22:59:00Z'))).toBe(false);
    expect(dayPassed('2027-03-28', new Date('2027-03-28T23:01:00Z'))).toBe(true); // summer time began that morning
  });
});

describe('the words', () => {
  it.each<[number, string]>([
    [0, 'The calendar has no coming date.'], [1, 'The calendar only has Sat 2 Jan.'], [3, 'The calendar only has Sat 2 Jan, Sun 3 Jan and Mon 4 Jan.'],
    [4, 'The calendar has Sat 2 Jan, Sun 3 Jan, Mon 4 Jan and 1 more date.'], [120, 'The calendar has Sat 2 Jan, Sun 3 Jan, Mon 4 Jan and 117 more dates.'],
  ])('%i dates', (n, want) => expect(hasWords(Array.from({ length: n }, (_, i) => on(new Date(Date.UTC(2027, 0, 2 + i)).toISOString().slice(0, 10))), TODAY)).toBe(want));
});

describe('the request', () => {
  const C = '11111111-1111-4111-8111-111111111111', D = '22222222-2222-4222-8222-222222222222', E = '9f8e7d6c-5b4a-4938-8271-605f4e3d2c1b';
  it('one key for one card, event and day; any other has its own', () => {
    const key = addKey(C, E, '2027-02-20');
    expect(key).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
    expect(addKey(C.toUpperCase(), E, '2027-02-20')).toBe(key);
    expect(new Set([key, addKey(D, E, '2027-02-20'), addKey(C, D, '2027-02-20'), addKey(C, E, '2027-02-21')]).size).toBe(4);
  });
  it('the day and its picture, and nothing else', () => {
    expect(addRequest(C, { id: E, version: 7 }, '2027-02-20', 'https://x/n.webp')).toEqual({
      p_envelope: { target_id: E, expected_version: 7, idempotency_key: addKey(C, E, '2027-02-20'), command: { kind: 'series.add_date', payload: { date: '2027-02-20' } } },
      p_date_commands: [{ kind: 'occurrence.set_override', payload: { cover_image_url: 'https://x/n.webp' } }],
    });
  });
});

it('a newer open flyer for the same event, and only that', () => {
  const newer = (o: Partial<InboxCard>, e: object = {}) => newerFor('s1', card(), [card(), card(e, { id: 'c2', created_at: '2026-12-31T10:00:00Z', ...o })], [HARBOUR], NOW);
  expect(newer({})).toBe(true);
  expect([newer({ created_at: '2026-12-31T08:00:00Z' }), newer({ status: 'binned' }), newer({ status: 'reading' }), newer({ created_at: 'nonsense' }), newer({}, { title: 'Zumba Aqua', venue_name: 'Pool' })]).toEqual([false, false, false, false, false]);
});
