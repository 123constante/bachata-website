import { describe, expect, it, vi } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn() } }));

import { parseProgramme, type PeopleRole } from '../../shared/programmeModel';
import { stageOf } from '../cardData';
import {
  askId, guestView, mergeNames, nameKey, passedSince, planNight, programmeWith, roleOf, whoIs,
  type FlyerName, type Found, type GuestRow, type Hit, type Night, type PeopleDraft,
} from '../guestPlan';
import type { InboxCard } from '../inboxApi';

type P = [id: string, name: string, role: string];
const S = (id: string, type: string, start: string | null, end: string | null, people: P[] = [], o: object = {}) => ({ id, type, start, end, people, o });
const night = (sessions: ReturnType<typeof S>[], own: [string, string, string][] = [], o: object = {}): Night => ({
  programme: parseProgramme({
    occurrence_id: 'o1', series_id: 's1', occurrence_date: '2027-01-08', version: 4, editable: true, not_editable_reason: null, ...o,
    sessions: sessions.map((s) => ({ series_item_id: s.id, type: s.type, title: s.type, start_time: s.start, end_time: s.end, ends_next_day: !!s.start && !!s.end && s.end <= s.start, level_keys: [], removed: false, day_offset: 0, ...s.o })),
    session_people: sessions.map((s) => ({ series_item_id: s.id, people: s.people.map(([profile_id, display_name, role]) => ({ profile_id, display_name, role })) })),
  }),
  own: own.map(([session, id, role]) => ({ session, id, role })),
});
const CLASS = S('c', 'class', '19:00', '20:00', [['t0', 'Tess Teacher', 'teaching']]);
const PARTY = S('p', 'party', '20:00', '23:00', [['d0', 'DJ Weekly', 'djing']]);
const hit = (id: string, name: string, ...roles: PeopleRole[]): Hit => ({ id, name, sub: 'London', roles });
const found = (...hits: Hit[]): Found => ({ hits, more: false });
const dj = (name: string): FlyerName => ({ name, role: 'djing' });
const who = (n: FlyerName, f: Found | undefined = found(hit(`id-${n.name}`, n.name, n.role ?? 'djing')), d: PeopleDraft = {}) => whoIs(n, f, d);
const build = (n: Night, names: FlyerName[], time: { start: string; end: string | null } | null = null) => {
  const whos = names.map((x) => who(x));
  return programmeWith(n, planNight(n, whos), new Map(whos.map((w) => [w.key, w.person?.id ?? ''])), time);
};

describe('who a name is: nothing is guessed', () => {
  it.each<[string, string | null, PeopleRole | null]>([
    ['DJ', 'DJ', 'djing'], ['guest dj', 'guest dj', 'djing'], ['DJs', 'DJs', 'djing'], ['teacher', 'Teacher', 'teaching'], ['teaching', 'teaching', 'teaching'], ['instructor', 'Instructor', 'teaching'],
    ['host', 'host', null], ['both', 'DJ and teacher', null], ['empty', null, null], ['adjacent letters', 'adjudicator', null],
  ])('role: %s', (_n, said, want) => expect(roleOf(said)).toBe(want));

  it('case, accents and spaces are one name; two roles for one name are asked', () => {
    expect(nameKey(' Jos\u00e9  DIAZ ')).toBe(nameKey('jose diaz'));
    expect(mergeNames([dj('Alex'), { name: 'ALEX', role: null }, { name: ' ', role: null }])).toEqual([dj('Alex')]);
    expect(mergeNames([dj('Alex'), { name: 'alex', role: 'teaching' }])).toEqual([{ name: 'Alex', role: null }]);
  });

  const none = found(), one = found(hit('a', 'Alex Example', 'djing')), two = found(hit('a', 'Alex Example', 'djing'), hit('b', 'ALEX example', 'djing'));
  const free: FlyerName = { name: 'Alex Example', role: null };
  it.each<[string, FlyerName, Found, PeopleDraft, string | null, PeopleRole | null, string | null]>([
    ['one with the role', dj('Alex Example'), one, {}, 'a', 'djing', null],
    ['one, but the search was cut short', dj('Alex Example'), { ...one, more: true }, {}, null, 'djing', 'Say who Alex Example is first.'],
    ['two', dj('Alex Example'), two, {}, null, 'djing', 'Say who Alex Example is first.'],
    ['two, one picked', dj('Alex Example'), two, { pick: { 'alex example': { id: 'b', name: 'Alex', roles: ['djing'] } } }, 'b', 'djing', null],
    ['none', dj('Alex Example'), none, {}, null, 'djing', 'Say who Alex Example is first.'],
    ['another name', dj('Alex Example'), found(hit('x', 'Alex Example Junior', 'djing')), {}, null, 'djing', 'Say who Alex Example is first.'],
    ['one with another role only', dj('Alex Example'), found(hit('a', 'Alex Example', 'teaching')), {}, null, 'djing', 'Say who Alex Example is first.'],
    ['no role printed: the one profile says it', free, found(hit('a', 'Alex Example', 'teaching')), {}, 'a', 'teaching', null],
    ['no role printed, a profile with both', free, found(hit('a', 'Alex Example', 'teaching', 'djing')), {}, 'a', null, 'Say if Alex Example is a DJ or a teacher first.'],
    ['the same, answered', free, found(hit('a', 'Alex Example', 'teaching', 'djing')), { role: { 'alex example': 'djing' } }, 'a', 'djing', null],
    ['a new person, no role yet', free, none, { pick: { 'alex example': { name: 'Alex Example', roles: [] } } }, null, null, 'Say if Alex Example is a DJ or a teacher first.'],
    ['a new person', dj('Alex Example'), none, { pick: { 'alex example': { name: 'Alex Example', roles: [] } } }, null, 'djing', null],
    ['a new person with no name typed', dj('Alex Example'), none, { pick: { 'alex example': { name: ' ', roles: [] } } }, null, 'djing', 'Type the name of the new person first.'],
    ['left out', dj('Alex Example'), none, { skip: { 'alex example': true } }, null, 'djing', null],
  ])('%s', (_n, name, f, d, id, role, need) => {
    const w = whoIs(name, f, d);
    expect([w.person?.id ?? null, w.role, w.need]).toEqual([id, role, need]);
  });

  it('a new person keeps one id for one name, and another name gets another', () => {
    const w = (name: string) => whoIs(dj('Alex'), found(), { pick: { alex: { name, roles: [] } } });
    const a = askId({}, w('Alex')), again = askId(a.d, w('  ALEX ')), b = askId(a.d, w('Alex B'));
    expect(again.id).toBe(a.id);
    expect(b.id).not.toBe(a.id);
  });
});

describe('what a date would get', () => {
  const A = dj('Alex Example');
  it.each<[string, Night, FlyerName[], string, string]>([
    ['nobody of its own', night([CLASS, PARTY]), [A], 'add', ''],
    ['its own guest DJ', night([CLASS, S('p', 'party', '20:00', '23:00', [['g', 'DJ Guest', 'djing']])], [['p', 'g', 'djing']]), [A], 'replace', ''],
    ['its own guest teacher, a DJ on the flyer', night([S('c', 'class', '19:00', '20:00', [['g', 'Guest T', 'teaching']]), PARTY], [['c', 'g', 'teaching']]), [A], 'add', ''],
    ['already on it as a weekly DJ', night([CLASS, PARTY]), [dj('dj weekly')], 'still', 'dj weekly: already right'],
    ['no party', night([CLASS]), [A], 'still', 'No party on this date for Alex Example'],
    ['no class', night([PARTY]), [{ name: 'Alex Example', role: 'teaching' }], 'still', 'No class on this date for Alex Example'],
    ['only a removed party', night([CLASS, S('p', 'party', '20:00', '23:00', [], { removed: true })]), [A], 'still', 'No party on this date for Alex Example'],
    ['no sessions', night([]), [A], 'still', 'No party on this date for Alex Example'],
    ['cancelled since', night([PARTY], [], { editable: false, not_editable_reason: 'date_cancelled' }), [A], 'still', 'This date is cancelled'],
    ['more than one day', night([PARTY], [], { editable: false, not_editable_reason: 'multi_day' }), [A], 'still', 'more than one day'],
    ['already 12 people', night([S('p', 'party', '20:00', '23:00', Array.from({ length: 12 }, (_, i): P => [`x${i}`, `X ${i}`, 'djing']))]), [A], 'still', 'already has 12 people'],
    ['its guest is also on it every week', night([S('p', 'party', '20:00', '23:00', [['g', 'DJ G', 'mc'], ['g', 'DJ G', 'djing']])], [['p', 'g', 'djing']]), [A], 'still', 'on it twice'],
    ['one can be saved and one cannot', night([PARTY]), [A, { name: 'Tia', role: 'teaching' }], 'add', 'No class on this date for Tia'],
  ])('%s', (_n, n, names, state, note) => {
    const plan = planNight(n, names.map((x) => who(x)));
    expect(plan.state).toBe(state);
    expect(plan.note).toContain(note);
    if (!note) expect(plan.note).toBe('');
  });

  it('a DJ goes to the first party, also past midnight; a teacher to the first class or masterclass', () => {
    const n = night([S('late', 'party', '00:30', '03:00'), S('m', 'masterclass', '18:00', '19:00'), S('c', 'class', '19:00', '20:00'), S('p', 'party', '21:00', '00:30')]);
    const out = build(n, [A, { name: 'Tia', role: 'teaching' }]).sessions;
    expect(out.map((s) => [s.series_item_id, s.people_add])).toEqual([
      ['late', undefined], ['m', [{ profile_id: 'id-Tia', role: 'teaching' }]], ['c', undefined], ['p', [{ profile_id: 'id-Alex Example', role: 'djing' }]],
    ]);
  });

  it('sends every session as it was read, and only the guest is new: a later weekly change still reaches the date', () => {
    const n = night([CLASS, PARTY, S('x', 'party', '23:00', '01:00', [], { removed: true })]);
    const out = build(n, [A]);
    expect(out).toMatchObject({ occurrence_id: 'o1', expected_version: 4 });
    expect(out.sessions.map(({ people_add: _p, ...s }) => s)).toEqual(n.programme.sessions);
  });

  it('takes off only the guest of the same role; the weekly people and the guest teacher stay', () => {
    const n = night([S('c', 'class', '19:00', '20:00', [['t0', 'T', 'teaching'], ['gt', 'Guest T', 'teaching']]), S('p', 'party', '20:00', '23:00', [['d0', 'DJ Weekly', 'djing'], ['g', 'DJ Guest', 'djing']])], [['c', 'gt', 'teaching'], ['p', 'g', 'djing']]);
    const [c, p] = build(n, [A]).sessions;
    expect(c).not.toHaveProperty('people_remove');
    expect(p).toMatchObject({ people_add: [{ profile_id: 'id-Alex Example', role: 'djing' }], people_remove: ['g'] });
  });

  it.each<[string, Night, { start: string; end: string | null }, [string, string, boolean][]]>([
    ['one session, new start and end', night([PARTY]), { start: '21:00', end: '01:00' }, [['21:00', '01:00', true]]],
    ['two sessions move by the same amount', night([CLASS, PARTY]), { start: '20:00', end: null }, [['20:00', '21:00', false], ['21:00', '00:00', true]]],
    ['earlier', night([CLASS, PARTY]), { start: '18:30', end: null }, [['18:30', '19:30', false], ['19:30', '22:30', false]]],
  ])('a new time in the same save is not put back: %s', (_n, n, time, want) => {
    expect(build(n, [A], time).sessions.map((s) => [s.start_time, s.end_time, s.ends_next_day])).toEqual(want);
  });
});

it('two people with one name: the one that was picked is added, though the other is on the date', () => {
  const n = night([S('p', 'party', '20:00', '23:00', [['a', 'Ana', 'djing']])]);
  const w = whoIs(dj('Ana'), found(hit('a', 'Ana', 'djing'), hit('b', 'Ana', 'djing')), { pick: { ana: { id: 'b', name: 'Ana', roles: ['djing'] } } });
  expect(planNight(n, [w])).toMatchObject({ state: 'add', already: [] });
});

describe('many dates', () => {
  const day = (i: number) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);
  const row = (i: number, n: Night | null, gone: string | null = null) => ({ key: `k${i}`, date: day(i), names: [dj('Alex Example')], gone, night: n });
  const ok = { 'alex example': found(hit('a', 'Alex Example', 'djing')) };
  const own = night([S('p', 'party', '20:00', '23:00', [['g', 'DJ Guest', 'djing']])], [['p', 'g', 'djing']]);

  it('31 dates: empty ones ticked, one with its own guest not, gone ones left alone', () => {
    const v = guestView([...Array.from({ length: 29 }, (_, i) => row(i, night([PARTY]))), row(29, own), row(30, null, 'Cancelled')], ok, false, {}, {});
    expect(v.rows.filter((r) => r.on)).toHaveLength(29);
    expect(v.rows[29]).toMatchObject({ on: false, plan: { state: 'replace' } });
    expect(v.rows[30].plan).toMatchObject({ state: 'still', note: 'Cancelled: left alone' });
    expect(v).toMatchObject({ who: [], why: undefined });
  });
  it('a tick kept from before does not turn on a date with nothing to do', () =>
    expect(guestView([row(0, null, 'Cancelled')], ok, false, {}, { k0: true }).rows[0].on).toBe(false));
  it('the search is on its way, failed, or finds nobody: it cannot be saved, and unticked it does not matter', () => {
    const why = (f: Record<string, Found> | null, failed: boolean, ticks = {}) => guestView([row(0, night([PARTY]))], f, failed, {}, ticks).why;
    expect([why(null, false), why(null, true), why({}, false), why({}, false, { k0: false })]).toEqual(['Looking up the names.', 'Look the names up again first.', 'Say who Alex Example is first.', undefined]);
  });
  it('over 100 dates is said', () => expect(guestView(Array.from({ length: 101 }, (_, i) => row(i, night([PARTY]))), ok, false, {}, {}).why).toBe('Tick 100 dates at most.'));
  it('a date that passed at midnight', () => {
    const rows = [{ date: '2026-12-31' }, { date: '2027-01-01' }] as GuestRow[];
    expect(passedSince(rows, new Date('2026-12-31T23:30:00Z'))).toBeUndefined();
    expect(passedSince(rows, new Date('2027-01-01T00:01:00Z'))?.date).toBe('2026-12-31');
  });
});

describe('the days on the card', () => {
  const D = (date: string, o = {}) => ({ occurrence_id: `o-${date}`, date, start: '19:00', end: '23:00', cancelled: false, venue_name: null, city: null, own_cover_url: null, ...o });
  const series = { series_id: 's1', name: 'Friday Fusion', status: 'live', organisers: [], venue_name: null, city: null, dates: [D('2027-01-08'), D('2027-01-15', { cancelled: true })] };
  const stage = (e: object) => stageOf({ id: 'x', status: 'ready', image_paths: [], words: null, read: { events: [{ kind: 'weekly', title: 'Friday Fusion', dates: [], ...e }] }, picked: {}, version: 1, created_at: '', updated_at: '' } as InboxCard, [series], { k: {} }, new Date('2026-12-31T12:00:00Z'));
  const g = (date: unknown, names: unknown = ['Alex']) => ({ date, names });
  it('each guest day is on, passed, cancelled or not there; the role comes from the people list', () => {
    const s = stage({ people: [{ name: 'ALEX', role: 'DJ' }], date_guests: [g('2026-12-18'), g('2027-01-08'), g('2027-01-15'), g('2027-01-22'), g('2027-01-29', []), g('nonsense'), null] });
    expect(s.s).toBe('dates');
    expect(s.s === 'dates' && s.about.nights.map((n) => [n.date, n.gone, n.names[0].role])).toEqual([
      ['2026-12-18', 'Date passed', 'djing'], ['2027-01-08', null, 'djing'], ['2027-01-15', 'Cancelled', 'djing'], ['2027-01-22', 'Not on the calendar', 'djing'],
    ]);
  });
  it('two lines for one day are one day, and several dates with one guest day still wait', () => {
    expect(stage({ date_guests: [g('2027-01-08'), g('2027-01-08', ['Sam'])] }).s).toBe('event');
    expect(stage({ dates: [{ date_start: '2027-01-15', year_printed: true }], date_guests: [g('2027-01-08')] }).s).toBe('later');
  });
});

describe('a guest is replaced only where the new one joins, and a tick is not lost', () => {
  const TIA: FlyerName = { name: 'Tia', role: 'teaching' };
  const both = night([S('c1', 'class', '19:00', '20:00', [['g1', 'Guest One', 'teaching']]), S('c2', 'class', '20:00', '21:00', [['g2', 'Guest Two', 'teaching']]), PARTY], [['c1', 'g1', 'teaching'], ['c2', 'g2', 'teaching']]);
  it('two classes with a guest each: the first gets the new teacher, the second keeps its own', () => {
    expect(planNight(both, [who(TIA)]).replaced.map((p) => p.id)).toEqual(['g1']);
    const [one, two] = build(both, [TIA]).sessions;
    expect(one).toMatchObject({ people_add: [{ profile_id: 'id-Tia', role: 'teaching' }], people_remove: ['g1'] });
    expect(two).not.toHaveProperty('people_add'); expect(two).not.toHaveProperty('people_remove');
  });
  const free: FlyerName = { name: 'Alex', role: null };
  const known = { alex: found(hit('a', 'Alex', 'djing', 'teaching')) };
  const date = night([S('c', 'class', '19:00', '20:00', [['t1', 'Guest Tess', 'teaching']]), PARTY], [['c', 't1', 'teaching']]);
  const view = (n: Night, ticks: Record<string, boolean>, role?: PeopleRole, key = 'guest') =>
    guestView([{ key, date: '2027-01-08', names: [free], gone: null, night: n }], known, false, role ? { role: { alex: role } } : {}, ticks).rows[0];
  it.each(['guest', 'k0'])('ticked, then answered: still ticked for DJ and for Teacher (%s)', (key) => {
    const ticks = { [view(date, {}, undefined, key).tick]: true };
    expect(Object.keys(ticks)).toEqual([`${key}|t1`]);
    expect([view(date, ticks, 'djing', key).on, view(date, ticks, 'teaching', key).on]).toEqual([true, true]);
    expect(view(date, ticks, 'djing', key).plan.replaced).toEqual([]);
  });
  it('unticked stays unticked, before the answer and after it', () => {
    expect(view(date, { 'guest|t1': false }, 'djing').on).toBe(false);
    expect(view(date, { 'guest|t1': true, guest: false }, 'djing').on).toBe(false);
    expect(view(date, {}, 'djing').on).toBe(false);
  });
  it('somebody new who would go needs a new tick', () => {
    expect(view(date, { guest: true }, 'teaching').on).toBe(false);
    expect(view(date, { 'guest|t9': true }, 'teaching').on).toBe(false);
    expect(view(date, { 'other|t1': true }, 'djing').on).toBe(false);
  });
});
