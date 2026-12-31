import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn() } }));

import type { EventWorkspace } from '../../events/eventModel';
import { parseDateDetail, type DateDetail } from '../../shared/seriesModel';
import { canOpen, stageOf, usualWhen } from '../cardData';
import { commandsFor, planChanges, venueOnList, type PlanInput, type Scope } from '../changePlan';
import type { InboxCard } from '../inboxApi';
import type { FlyerFacts, MatchDate, MatchSeries } from '../match';

const NOW = new Date('2026-12-31T12:00:00Z');
const on = (date: string, o: Partial<MatchDate> = {}): MatchDate => ({ occurrence_id: `o-${date}`, date, start: '19:00', end: '23:00', cancelled: false, venue_name: 'Sample Hall', city: 'London', own_cover_url: null, ...o });
const series = (o: Partial<MatchSeries> = {}): MatchSeries => ({ series_id: 's1', name: 'Friday Fusion', status: 'live', organisers: [], venue_name: 'Sample Hall', city: 'London', dates: [on('2027-01-08'), on('2027-01-15')], ...o });
const session = (id: string, start: string, end: string) => ({ item: { id, type: 'party', title: 'Party', start_time: `${start}:00`, end_time: end ? `${end}:00` : null }, people: [] });
const program = (...items: unknown[]) => [{ day: { id: 'd' }, sections: [{ section: { id: 'x', kind: 'party' }, items }] }];
const ws = (o: Record<string, unknown> = {}, tree: unknown = program(session('i1', '19:00', '23:00'))) => ({
  series: { id: 's1', name: 'Friday Fusion', slug: 'ff', format: 'recurring', version: 7, recurrence_rule: { mode: 'weekly' }, default_venue_id: 'v1', default_description: 'Old words', default_cover_image_url: 'https://x/old.webp', ...o },
  program: tree, dates: [], firstSessionStart: '19:00:00',
}) as unknown as EventWorkspace;
const detail = (o: Partial<DateDetail> = {}) => ({ occurrenceId: 'o-2027-01-08', date: '2027-01-08', version: 3, start: '19:00', end: '23:00', venueId: 'v1', titleOverride: null, descriptionOverride: null, coverImageUrl: 'https://x/old.webp', ...o }) as DateDetail;
const venues = [{ id: 'v1', name: 'Sample Hall' }, { id: 'v2', name: 'Dance Loft' }, { id: 'v3', name: 'Twin Rooms North' }, { id: 'v4', name: 'Twin Rooms South' }] as PlanInput['venues'];
const facts = (o: Partial<FlyerFacts> = {}): FlyerFacts => ({ title: 'Friday Fusion', organiser: null, venue: 'Sample Hall', start: '19:00', end: '23:00', dates: ['2027-01-08'], yearGuessed: false, ...o });
const input = (scope: Scope, f: Partial<FlyerFacts> = {}, o: Partial<PlanInput> = {}): PlanInput => ({ scope, facts: facts(f), words: null, ws: ws(), detail: detail(), series: series(), venues, ...o });
const ids = (i: PlanInput) => planChanges(i).rows.map((r) => (r.why ? `${r.id}!` : r.id));
const ALL = { title: 'New Name', venue: 'Dance Loft', start: '20:00', end: '01:00' };
const every = new Set(['name', 'time', 'venue', 'words'] as const);
const send = (i: PlanInput, rows: ReadonlySet<'name' | 'time' | 'venue' | 'words'> = every, coverUrl: string | null = null, ownPictures: { id: string; version: number }[] = []) =>
  commandsFor(i, planChanges(i), { rows, coverUrl, cityId: 'c2', ownPictures }).map(({ idempotency_key: _k, ...e }) => e);

describe('what differs', () => {
  it.each<[string, PlanInput, string[]]>([
    ['nothing', input('one'), []],
    ['all four', input('one', ALL, { words: 'New words' }), ['time', 'venue', 'words', 'name']],
    ['a flyer with nothing read', input('one', { title: null, venue: null, start: null, end: null }), []],
    ['the same words with other spacing', input('one', {}, { words: ' Old\n words ' }), []],
    ['an end the same as the start is a misread', input('one', { end: '19:00' }), []],
    ['a venue not on the list cannot be ticked', input('one', { venue: 'Harbour Club' }), ['venue!']],
    ['a venue that could be two cannot be ticked', input('one', { venue: 'Twin Rooms' }), ['venue!']],
    ['a name over 80 letters', input('one', { title: 'x'.repeat(81) }), ['name!']],
    ['words over 4000 letters', input('one', {}, { words: 'x'.repeat(4001) }), ['words!']],
    ['a festival keeps its times', input('one', { start: '20:00' }, { ws: ws({ format: 'festival' }) }), ['time!']],
    ['every week, one session', input('every', { start: '20:00' }), ['time']],
    ['every week, two sessions', input('every', { start: '20:00' }, { ws: ws({}, program(session('i1', '19:00', '20:00'), session('i2', '20:00', '23:00'))) }), ['time!']],
    ['every week, one date at its own time', input('every', { start: '20:00' }, { series: series({ dates: [on('2027-01-08'), on('2027-01-15', { start: '18:00' })] }) }), ['time!']],
    ['no end on the date: it cannot be given one here', input('one', {}, { detail: detail({ end: null }) }), ['time!']],
    ['no time at all on the date', input('one', {}, { detail: detail({ start: null, end: null }) }), ['time']],
    ['no venue on the calendar', input('one', {}, { ws: ws({ default_venue_id: null }), detail: detail({ venueId: null }), series: series({ venue_name: null, dates: [on('2027-01-08', { venue_name: null })] }) }), ['venue']],
    ['the date has its own name and words', input('one', { title: 'Special' }, { words: 'Own', detail: detail({ titleOverride: 'Special', descriptionOverride: 'Own' }) }), []],
  ])('%s', (_n, i, want) => expect(ids(i)).toEqual(want));

  it('shows the old value beside the new one, and an end that keeps the length', () => {
    expect(planChanges(input('one', { start: '20:30', end: null })).rows).toEqual([{ id: 'time', title: 'Time', now: '7pm to 11pm', flyer: '8:30pm to 12:30am' }]);
  });
  it('a new start on a date with no end does not promise the end', () => {
    const i = input('one', { start: '20:00' }, { detail: detail({ end: null }) });
    expect(planChanges(i).rows[0]).toMatchObject({ now: '7pm', flyer: '8pm' });
    expect(send(i)[0].command.payload).toEqual({ new_local_start: '20:00', new_local_end: null });
  });
  it.each([['19:00', '00:00', '7pm to 12am'], ['19:30', '00:30', '7:30pm to 12:30am'], ['12:00', '13:05', '12pm to 1:05pm'], ['19:00', null, '7pm']])('shows %s to %s as %s', (start, end, want) => {
    expect(planChanges(input('one', { start: '21:00' }, { detail: detail({ start, end }) })).rows[0].now).toBe(want);
  });
  it('a pick made for one event on the flyer is not used for another', () => {
    const c = card([flyer(), flyer({ title: 'Mystery', dates: [] })], { picked: { series_id: 's1', ev: 0 } });
    expect([undefined, 0, 1, -1].map((ev) => stageOf(c, [series()], { k: {}, ev }, NOW).s)).toEqual(['event', 'event', 'ask', 'several']);
  });
  it('an exact venue name wins over a longer one', () => {
    expect(venueOnList('Dance Loft', [...venues, { id: 'v9', name: 'Dance Loft Annex' } as (typeof venues)[number]])?.id).toBe('v2');
  });
});

describe('a date with several sessions', () => {
  const MOVES = 'All sessions on this date move by the same amount.';
  const ELSEWHERE = 'Change the end time on the event page.';
  // A 20:00 to 21:00 class, then a party from 21:00 to 01:00.
  const night = (f: Partial<FlyerFacts>, d: Partial<DateDetail> = {}) => input('one', f, { detail: detail({ start: '20:00', end: '01:00', sessionCount: 2, ...d }) });
  const sent = (start: string) => [{ target_id: 'o-2027-01-08', expected_version: 3, command: { kind: 'occurrence.set_time', payload: { new_local_start: start, new_local_end: null } } }];
  it.each<[string, PlanInput, object | null, unknown[]]>([
    ['start only', night({ start: '20:30', end: null }), { now: '8pm to 1am', flyer: '8:30pm', note: MOVES }, sent('20:30')],
    ['start, and an end that moves with it', night({ start: '20:30', end: '01:30' }), { now: '8pm to 1am', flyer: '8:30pm', note: MOVES }, sent('20:30')],
    ['start, and another end', night({ start: '20:30', end: '01:00' }), { now: '8pm to 1am', flyer: '8:30pm', note: MOVES, elsewhere: ELSEWHERE }, sent('20:30')],
    ['a start past midnight', night({ start: '00:30', end: '04:00' }), { now: '8pm to 1am', flyer: '12:30am', note: MOVES, elsewhere: ELSEWHERE }, sent('00:30')],
    ['end only', night({ start: '20:00', end: '02:00' }), { now: '8pm to 1am', flyer: '8pm to 2am', why: ELSEWHERE }, []],
    ['end only, no start on the flyer', night({ start: null, end: '02:00' }), { now: '8pm to 1am', flyer: '8pm to 2am', why: ELSEWHERE }, []],
    ['no end on the date, end only', night({ start: '20:00', end: '02:00' }, { end: null }), { now: '8pm', flyer: '8pm to 2am', why: ELSEWHERE }, []],
    ['no end on the date, start and end', night({ start: '20:30', end: '02:00' }, { end: null }), { now: '8pm', flyer: '8:30pm', note: MOVES, elsewhere: ELSEWHERE }, sent('20:30')],
    ['the same times', night({ start: '20:00', end: '01:00' }), null, []],
    ['a festival', input('one', { start: '20:30' }, { ws: ws({ format: 'festival' }), detail: detail({ sessionCount: 5 }) }), { why: 'Festival times are not changed here.' }, []],
    ['one session: start and end, as before', night({ start: '20:30', end: '02:00' }, { sessionCount: 1 }), { now: '8pm to 1am', flyer: '8:30pm to 2am' }, [{ target_id: 'o-2027-01-08', expected_version: 3, command: { kind: 'occurrence.set_time', payload: { new_local_start: '20:30', new_local_end: '02:00' } } }]],
    ['one session: end only, as before', night({ start: '20:00', end: '02:00' }, { sessionCount: 1 }), { now: '8pm to 1am', flyer: '8pm to 2am' }, [{ target_id: 'o-2027-01-08', expected_version: 3, command: { kind: 'occurrence.set_time', payload: { new_local_start: '20:00', new_local_end: '02:00' } } }]],
  ])('%s', (_n, i, row, commands) => {
    const { rows } = planChanges(i);
    if (row && 'why' in row) expect(rows).toEqual([expect.objectContaining(row)]);
    else expect(rows).toEqual(row ? [{ id: 'time', title: 'Time', ...row }] : []);
    expect(send(i)).toEqual(commands);
  });
  it('counts the sessions the date really has: added ones yes, cancelled ones and base items with no time no', () => {
    const item = (o: object = {}) => ({ start_time: '20:00:00', end_time: '21:00:00', ...o });
    const count = (program: unknown, added: unknown) => parseDateDetail({ program, added_sessions: added }).sessionCount;
    expect([count([item(), item({ cancelled: true })], []), count([item()], [item()]), count([item(), item({ start_time: null })], null), count(null, null)]).toEqual([1, 2, 1, 0]);
  });
});

describe('the commands', () => {
  it('one date: its own changes, then its time, at the version shown', () => {
    expect(send(input('one', ALL, { words: 'New words' }), every, 'https://x/new.webp')).toEqual([
      { target_id: 'o-2027-01-08', expected_version: 3, command: { kind: 'occurrence.set_override', acknowledge_people: true, payload: { venue_id: 'v2', city_id: 'c2', cover_image_url: 'https://x/new.webp', description: 'New words', title: 'New Name' } } },
      // The first command already moved the date on, so a version here would refuse the whole save.
      { target_id: 'o-2027-01-08', command: { kind: 'occurrence.set_time', payload: { new_local_start: '20:00', new_local_end: '01:00' } } },
    ]);
  });
  it('the time alone carries the version', () => {
    expect(send(input('one', { start: '20:00' }))).toEqual([{ target_id: 'o-2027-01-08', expected_version: 3, command: { kind: 'occurrence.set_time', payload: { new_local_start: '20:00', new_local_end: '23:00' } } }]);
  });
  it('every week: ticked dates first, then the event, then its times', () => {
    const out = send(input('every', ALL, { words: 'New words' }), every, 'https://x/new.webp', [{ id: 'o-2027-01-15', version: 9 }]);
    expect(out.map((e) => [e.target_id, e.expected_version, e.command.kind])).toEqual([['o-2027-01-15', 9, 'occurrence.set_override'], ['s1', 7, 'series.upsert'], ['s1', 7, 'series.set_program']]);
    expect(out[1].command.payload).toEqual({ name: 'New Name', default_description: 'New words', default_venue_id: 'v2', default_city_id: 'c2', default_cover_image_url: 'https://x/new.webp' });
    expect(JSON.stringify(out[2].command.payload)).toContain('"id":"i1","title":"Party","type":"party","start_time":"20:00","end_time":"01:00"');
  });
  it('only ticked rows are sent, and the event keeps its name', () => {
    expect(send(input('every', ALL), new Set(['venue'] as const))[0].command.payload).toEqual({ name: 'Friday Fusion', default_venue_id: 'v2', default_city_id: 'c2' });
    expect(send(input('one', ALL), new Set())).toEqual([]);
    expect(send(input('every', ALL), new Set())).toEqual([]);
  });
  it('a row that cannot be ticked is never sent, even when a tick was kept', () => {
    expect(send(input('one', { venue: 'Harbour Club' }))).toEqual([]);
  });
  it('no price, ever', () => {
    for (const scope of ['one', 'every'] as const) expect(JSON.stringify(send(input(scope, ALL, { words: 'w' }), every, 'https://x/n.webp'))).not.toMatch(/pass|price/i);
  });
});

const flyer = (e: Record<string, unknown> = {}) => ({ kind: 'one_off', title: 'Friday Fusion', venue_name: 'Sample Hall', start_time: '19:00', dates: [{ date_start: '2027-01-08', year_printed: true }], ...e });
const card = (events: unknown[] | null, o: Partial<InboxCard> = {}): InboxCard => ({ id: 'c', status: 'ready', image_paths: ['p'], words: null, read: events && { events }, picked: {}, version: 1, created_at: NOW.toISOString(), updated_at: NOW.toISOString(), ...o });
const many = Array.from({ length: 120 }, (_, i) => on(new Date(Date.UTC(2027, 0, 1 + i * 7)).toISOString().slice(0, 10)));

describe('what a card is about', () => {
  const d = (dates: unknown[]) => ({ dates });
  it.each<[string, InboxCard, MatchSeries[], string, boolean]>([
    ['its printed date', card([flyer()]), [series()], 'event 2027-01-08', true],
    ['read = null', card(null, { read: null }), [series()], 'unread', true],
    ['read but empty', card([]), [series()], 'ask unread', true],
    ['empty, with an event picked', card([], { picked: { series_id: 's1' } }), [series()], 'event ask', true],
    ['the picked event is gone', card([flyer()], { picked: { series_id: 'gone' } }), [series()], 'ask gone', true],
    ['several events', card([flyer(), flyer({ title: 'Other' })]), [series()], 'several', true],
    ['cancelled', card([flyer({ kind: 'cancelled' })]), [series()], 'cancel', true],
    ['cancelled, no such event: asked, never a new event', card([flyer({ kind: 'cancelled', title: 'Zumba Aqua', venue_name: 'Pool' })]), [series()], 'ask none', true],
    ['two events, one cancelled', card([flyer({ kind: 'cancelled' }), flyer({ title: 'Other' })]), [series()], 'later', false],
    ['moved', card([flyer({ kind: 'moved' })]), [series()], 'cancel', true],
    ['paused', card([flyer({ kind: 'pause' })]), [series()], 'later', false],
    ['several dates', card([flyer(d([{ date_start: '2027-01-08', year_printed: true }, { date_start: '2027-01-15', year_printed: true }]))]), [series()], 'later', false],
    ['a new event', card([flyer({ title: 'Zumba Aqua', venue_name: 'Pool' })]), [series()], 'ask none', false],
    ['the date has passed', card([flyer(d([{ date_start: '2026-12-25', year_printed: true }]))]), [series()], 'event ask passed', true],
    ['its date is cancelled', card([flyer()]), [series({ dates: [on('2027-01-08', { cancelled: true }), on('2027-01-15')] })], 'event ask cancelled on', true],
    ['every week, no date', card([flyer({ kind: 'weekly', dates: [{ weekday_printed: 'Friday' }] })]), [series()], 'event 2027-01-08', true],
    ['no coming dates', card([flyer()]), [series({ dates: [] })], 'event ask not on', true],
    ['over 100 dates, a far one', card([flyer(d([{ date_start: '2029-04-06', year_printed: true }]))]), [series({ dates: many })], 'event 2029-04-06', true],
    ['done', card([flyer()], { status: 'done' }), [series()], 'done', true],
    ['still reading', card(null, { status: 'reading' }), [series()], 'reading', false],
  ])('%s', (_n, c, all, want, opens) => {
    const s = stageOf(c, all, { k: {} }, NOW);
    const text = s.s === 'event' ? `event ${s.about.date?.date ?? 'ask'} ${s.about.dateNote ?? ''}` : s.s === 'ask' ? `ask ${s.why}` : s.s;
    for (const word of want.split(' ')) expect(text).toContain(word);
    expect(canOpen(c, all, NOW)).toBe(opens);
  });
  it.each<[string, string[], string | null]>([
    ['weekly', ['2027-01-07', '2027-01-14', '2027-01-21'], 'Thursday'],
    ['weekly, with weeks off', ['2027-01-07', '2027-01-28', '2027-02-04'], 'Thursday'],
    ['first Thursday of the month', ['2027-01-07', '2027-02-04', '2027-03-04'], null],
    ['every second week', ['2027-01-07', '2027-01-21', '2027-02-04'], null],
    ['one date', ['2027-01-07'], null],
    ['two days a week', ['2027-01-07', '2027-01-08', '2027-01-14'], null],
    ['no dates', [], null],
  ])('names a weekday only when it runs every week: %s', (_n, days, want) => {
    const s = stageOf(card([], { picked: { series_id: 's1' } }), [series({ dates: days.map((x) => on(x)) })], { k: {} }, NOW);
    expect(s.s === 'event' && s.about.weekday).toBe(want);
    expect(usualWhen(series({ dates: days.map((x) => on(x)) }))).toBe(want && 'Thursdays, 7pm');
  });
  it('a cancelled week does not make it every second week, and the usual time is the one most dates have', () => {
    const [a, b, c] = ['2027-01-07', '2027-01-14', '2027-01-21'];
    expect(usualWhen(series({ dates: [on(a), on(b, { cancelled: true }), on(c)] }))).toBe('Thursdays, 7pm');
    expect(usualWhen(series({ dates: [on(a, { start: '18:00' }), on(b, { start: '19:30' }), on(c, { start: '19:30' })] }))).toBe('Thursdays, 7:30pm');
    expect(usualWhen(series({ dates: [on(a, { start: '18:00' }), on(b)] }))).toBe('Thursdays');
    expect(usualWhen(series({ dates: [on(a, { start: null }), on(b, { start: null })] }))).toBe('Thursdays');
  });
  it('several events on one flyer: each row says its date', () => {
    const date = (day: string) => ({ date_start: day, year_printed: true });
    const s = stageOf(card([
      flyer(), flyer(d([date('2027-01-08'), date('2027-01-15')])), flyer(d([])),
      flyer({ kind: 'weekly', dates: [{ ...date('2026-09-04'), weekday_printed: 'Friday' }] }), flyer({ kind: 'monthly', dates: [{ weekday_printed: 'Friday' }] }),
    ]), [series()], { k: {} }, NOW);
    expect(s.s === 'several' && s.names).toEqual(['Friday Fusion, Fri 8 Jan', 'Friday Fusion, 2 dates', 'Friday Fusion', 'Friday Fusion, Fridays', 'Friday Fusion']);
  });
  it('a date picked on the card is used, and a printed one is not overruled', () => {
    const at = (c: InboxCard) => { const s = stageOf(c, [series()], { k: {}, date: '2027-01-15' }, NOW); return s.s === 'event' && s.about.date?.date; };
    expect(at(card([flyer({ dates: [] })]))).toBe('2027-01-15');
    expect(at(card([flyer()]))).toBe('2027-01-08');
  });
});
