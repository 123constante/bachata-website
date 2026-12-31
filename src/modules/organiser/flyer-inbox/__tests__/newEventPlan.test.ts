import { describe, expect, it } from 'vitest';
import type { VenueOption } from '../../shared/publicVenues';
import type { WhoPage } from '../../p3/new/WhoIsItFor';
import { canOpen, stageOf } from '../cardData';
import type { InboxCard } from '../inboxApi';
import type { FlyerFacts, MatchSeries } from '../match';
import { firstDate, newCommands, newSeriesIdFor, newView, type FreshFrom, type NewInput } from '../newEventPlan';

const TODAY = '2026-12-31', NOW = new Date('2026-12-31T12:00:00Z'), CARD = '11111111-1111-4111-8111-111111111111';
const facts = (o: Partial<FlyerFacts> = {}): FlyerFacts => ({ title: 'Zumba Aqua', organiser: 'Pool People', venue: 'City Pool', start: '20:00', end: '23:00', dates: ['2027-01-08'], yearGuessed: false, ...o });
const from = (o: Partial<FreshFrom> = {}): FreshFrom => ({ facts: facts(), date: '2027-01-08', words: '', sessions: [], names: [], blank: false, ...o });
const page = (id: string, name: string, live = true): WhoPage => ({ id, name, photo: null, town: null, mine: false, live });
const VENUES = [{ id: 'v1', name: 'City Pool', city_name: 'London' }, { id: 'v2', name: 'Dance Loft', city_name: 'London' }] as VenueOption[];
const input = (o: Partial<NewInput> = {}): NewInput => ({ fresh: { freq: 'one' }, from: from(), venues: VENUES, pages: [page('o1', 'Pool People'), page('o2', 'Other')], found: {}, lookupFailed: false, people: {}, hasPicture: true, today: TODAY, ...o });

describe('what is still missing', () => {
  it.each<[string, Partial<NewInput>, string | undefined]>([
    ['nothing', {}, undefined],
    ['nothing was read', { from: from({ facts: facts({ title: null, organiser: null, venue: null, start: null, end: null, dates: [] }), date: '', blank: true }), fresh: {} }, 'Still needed: name, date, time, end time, venue, one date or every week.'],
    ['the end', { from: from({ facts: facts({ end: null }) }) }, 'Still needed: end time.'],
    ['a past date wins', { fresh: { date: '2026-12-30' } }, 'Pick a coming date first.'],
    ['today is fine', { fresh: { freq: 'one', date: TODAY } }, undefined],
    ['after midnight is fine', { fresh: { freq: 'one', end: '02:00' } }, undefined],
    ['Change is open', { fresh: { freq: 'one', venuePick: true } }, 'Still needed: venue.'],
    ['no picture', { hasPicture: false }, 'Still needed: a flyer picture.'],
    ['a name taken out', { fresh: { freq: 'one', name: ' ' } }, 'Still needed: name.'],
    ['names not looked up yet', { from: from({ names: [{ name: 'Nova', role: 'djing' }] }), found: null }, 'Looking up the names.'],
    ['names lookup failed', { from: from({ names: [{ name: 'Nova', role: 'djing' }] }), found: null, lookupFailed: true }, 'Look the names up again first.'],
  ])('%s', (_name, o, why) => { expect(newView(input(o)).why).toBe(why); });
  it('the same start and end is refused before it is sent', () => {
    expect(newView(input({ fresh: { freq: 'one', end: '20:00' } })).why).toBeTruthy();
  });
});

describe('who and where', () => {
  it.each<[string, WhoPage[], string | null, string | null]>([
    ['the same name', [page('o1', 'Pool People')], 'pool people', 'o1'],
    ['two pages with it', [page('o1', 'Pool People'), page('o2', 'Pool People')], 'Pool People', null],
    ['nearly the same', [page('o1', 'Pool People London')], 'Pool People', null],
    ['not live', [page('o1', 'Pool People', false)], 'Pool People', null],
    ['none on the flyer', [page('o1', 'Pool People')], null, null],
  ])('organiser: %s', (_name, pages, organiser, id) => {
    expect(newView(input({ pages, from: from({ facts: facts({ organiser }) }) })).organiser?.id ?? null).toBe(id);
  });
  it('over 100 organisers: the near ones only, the picked one among them', () => {
    const pages = [...Array.from({ length: 150 }, (_, i) => page(`x${i}`, `Page ${i}`)), page('o9', 'Pool People London')];
    const v = newView(input({ pages, fresh: { freq: 'one', organiser: 'x120' } }));
    expect(v.organisers.map((p) => p.id)).toEqual(['x120', 'o9']);
  });
  it('two venues that fit: none is picked', () => {
    const v = newView(input({ venues: [VENUES[0], { ...VENUES[0], id: 'v9' }] }));
    expect([v.venue, v.venues.length]).toEqual([null, 2]);
  });
});

describe('the first date', () => {
  it.each<[string, Partial<FlyerFacts>, boolean, number | null, string]>([
    ['one date', {}, false, null, '2027-01-08'],
    ['one date in the past stays', { dates: ['2026-12-20'] }, false, null, '2026-12-20'],
    ['weekly from long ago: the next one', { dates: ['2026-09-04'] }, true, 5, '2027-01-01'],
    ['weekly, a weekday only', { dates: [] }, true, 4, TODAY],
    ['weekly, no day at all', { dates: [] }, true, null, ''],
    ['weekly over the clock change', { dates: ['2027-03-26'] }, true, 5, '2027-03-26'],
  ])('%s', (_name, o, weekly, weekday, want) => { expect(firstDate(facts(o), weekly, weekday, TODAY)).toBe(want); });
});

describe('the commands', () => {
  const at = { coverUrl: 'https://x/a.webp', cityId: 'c1', today: TODAY };
  it('the clock change week keeps the times as printed', () => {
    const view = newView(input({ fresh: { freq: 'every', date: '2027-03-28', start: '20:00', end: '01:30' } }));
    const out = newCommands(CARD, { view, freq: 'every', sessions: [] }, new Map(), at);
    expect(out[2].command.payload).toMatchObject({ mode: 'weekly', weekdays: [0] });
    expect(JSON.stringify(out[3])).toContain('"start_time":"20:00","end_time":"01:30"');
  });
  it('another card: another event and other keys; the same card: the same', () => {
    const view = newView(input()), save = { view, freq: 'one' as const, sessions: [] };
    const other = '22222222-2222-4222-8222-222222222222';
    const [a, b, again] = [CARD, other, CARD].map((c) => newCommands(c, save, new Map(), at));
    const keys = (x: typeof a) => x.map((e) => e.idempotency_key);
    expect(new Set([...keys(a), ...keys(b), a[0].target_id, b[0].target_id]).size).toBe(10);
    expect(again).toEqual(a);
    expect(newSeriesIdFor(CARD)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
  });
  it('no organiser, or something missing: nothing', () => {
    for (const o of [{ pages: [] }, { fresh: { freq: 'one' as const, end: '' } }]) expect(newCommands(CARD, { view: newView(input(o)), freq: 'one', sessions: [] }, new Map(), at)).toEqual([]);
  });
});

describe('which card opens', () => {
  const series: MatchSeries = { series_id: 's1', name: 'Friday Fusion', status: 'live', organisers: [], venue_name: 'Sample Hall', city: 'London', dates: [] };
  const card = (e: object, o: Partial<InboxCard> = {}): InboxCard => ({ id: CARD, status: 'ready', image_paths: ['p'], words: null, read: { events: [{ kind: 'one_off', title: 'Zumba Aqua', venue_name: 'Pool', dates: [{ date_start: '2027-01-08', year_printed: true }], ...e }] }, picked: {}, version: 1, created_at: NOW.toISOString(), updated_at: NOW.toISOString(), ...o });
  const two = [{ date_start: '2027-01-08', year_printed: true }, { date_start: '2027-01-15', year_printed: true }];
  it.each<[string, InboxCard, string | undefined, string]>([
    ['no match', card({}), undefined, 'new'],
    ['a match, but it is said to be new', card({ title: 'Friday Fusion' }), 'new', 'new'],
    ['never read, said to be new', card({}, { read: null, status: 'failed' }), 'new', 'new'],
    ['cancelled is never new', card({ kind: 'cancelled' }), 'new', 'ask'],
    ['off until a day is never new', card({ pause_until: '2027-02-05' }), 'new', 'ask'],
    ['monthly', card({ kind: 'monthly' }), undefined, 'create'],
    ['several dates', card({ dates: two }), undefined, 'later'],
  ])('%s', (_name, c, picked, want) => {
    expect(stageOf(c, [series], { k: {}, series: picked }, NOW).s).toBe(want);
    if (!picked) expect(canOpen(c, [series], NOW)).toBe(want !== 'later');
  });
});
