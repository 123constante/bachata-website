import { describe, expect, it } from 'vitest';
import { addDay, blankDays, canAddDay, daysOf, dropDay, dropPass, droppedPasses, passesOf, programDays, putPass, putSession, treeOf, type FestSession } from '../festivalModel';

const person = (id: string, sort: number, extra = {}) => ({ id: `pp-${id}`, profile_id: id, profile_type: 'teacher', role: 'teaching', level: 'advanced', sort_order: sort, display_name: id, ...extra });
const item = (id: string, over: Record<string, unknown> = {}, people: unknown[] = []) => ({
  item: { id, title: id, type: 'class', start_time: '11:00:00', end_time: '12:00:00', room: 'Main', venue_room_id: 'r1', level_keys: ['beginner'], style: 'sensual', theme: 't', track_id: 'tr', parallel_group_id: 'pg', sort_order: 3, later_key: 'x', ...over }, people,
});
const day = (id: string, off: number, sections: unknown[]) => ({ day: { id, day_index: off, date_offset_days: off, label: `L${off}`, sort_order: off + 10, later_key: 1 }, sections });
const section = (id: string, kind: string, items: unknown[], label: string | null = null) => ({ section: { id, kind, sort_order: 4, label_override: label }, items });
/** The kinds and labels stored on real festivals (2026-12-29 survey). */
const PROGRAM = [
  day('d1', 0, [section('s1', 'classes', [item('a', {}, [person('t1', 0), person('mc', 1, { role: 'mc' })]), item('b')], 'Morning'), section('s2', 'party', [item('p', { type: 'party', level_keys: [], start_time: '22:00:00', end_time: '03:00:00' })])]),
  day('d2', 1, [section('s3', 'masterclass', [item('m', { type: 'masterclass' }), item('odd', { type: 'competition' }, [person('t2', 0)])]), section('s4', 'social', [item('q', { type: 'party', level_keys: [] })]), section('s5', 'competition', [])]),
  day('d3', 2, []),
];
type Out = { id?: string; date_offset_days: number; sections: { id?: string; kind: string; items: { id?: string; people: Record<string, unknown>[]; [k: string]: unknown }[] }[] }[];
const out = (t: unknown) => t as Out;
const before = out(programDays(treeOf(PROGRAM)));
const items = (o: Out) => o.flatMap((d) => d.sections.flatMap((s) => s.items));
const view = (key: string) => daysOf(treeOf(PROGRAM), '2027-01-29').flatMap((d) => d.sessions).find((s) => s.key === key) as FestSession;

describe('the programme goes back whole', () => {
  it('sends every stored key of every row, unknown keys too, and the people order', () => {
    expect(before[0]).toMatchObject({ ...PROGRAM[0].day });
    expect(items(before).find((i) => i.id === 'a')).toMatchObject({ ...item('a').item, people: [{ profile_id: 't1', level: 'advanced', sort: 0 }, { profile_id: 'mc', role: 'mc', sort: 1 }] });
    expect(items(before)).toHaveLength(6);
  });
  it.each(['a', 'b', 'p', 'm', 'odd', 'q'])('an untouched Done on %s changes nothing', (key) => {
    const s = view(key);
    expect(out(programDays(putSession(treeOf(PROGRAM), 0, { ...s, people: key === 'odd' ? [] : s.people })))).toEqual(before);
  });
  it('editing one session sends every other session, person and field unchanged', () => {
    const s = view('a');
    const after = out(programDays(putSession(treeOf(PROGRAM), 0, { ...s, title: 'New', people: [...(s.people ?? []), { id: 't9', name: 'N', role: 'teaching', origin: 'added', removed: false }] })));
    expect(items(after).filter((i) => i.id !== 'a')).toEqual(items(before).filter((i) => i.id !== 'a'));
    const was = items(before).find((i) => i.id === 'a')!;
    const now = items(after).find((i) => i.id === 'a')!;
    expect(now).toEqual({ ...was, title: 'New', people: [...was.people, { profile_id: 't9', profile_type: 'teacher', role: 'teaching', level: null, sort_order: 2, sort: 2 }] });
    expect(after.map((d) => ({ ...d, sections: 0 }))).toEqual(before.map((d) => ({ ...d, sections: 0 })));
  });
  it('a new party goes to its own day and section, with no id', () => {
    const after = out(programDays(putSession(treeOf(PROGRAM), 2, { key: 'new', original: null, type: 'party', title: 'Last', start: '21:00', end: '', levels: [], removed: false, people: [], section: 'Party' })));
    expect(after[2].sections).toHaveLength(1);
    expect(after[2].sections[0]).toMatchObject({ kind: 'party', items: [{ title: 'Last', end_time: null }] });
    expect(after[2].sections[0].items[0].id).toBeUndefined();
    expect(after.slice(0, 2)).toEqual(before.slice(0, 2));
  });
  it('every stored session is on screen, whatever its section', () => {
    expect(daysOf(treeOf(PROGRAM), '2027-01-29').map((d) => [d.date, d.sessions.map((s) => s.section)])).toEqual([
      ['2027-01-29', ['Classes', 'Classes', 'Party']], ['2027-01-30', ['Masterclasses', 'Masterclasses', 'Party']], ['2027-01-31', []]]);
  });
});

describe('days', () => {
  it('removing a middle day leaves every other day on its own date; the first day never goes', () => {
    const t = treeOf(PROGRAM);
    expect(out(programDays(dropDay(t, 1)))).toEqual([before[0], before[2]]);
    expect(dropDay(t, 0)).toBe(t);
  });
  it('a day is added after the last one, up to 14, also after a gap', () => {
    const gap = dropDay(treeOf(PROGRAM), 1);
    expect(out(programDays(addDay(gap))).at(-1)).toMatchObject({ day_index: 3, date_offset_days: 3 });
    expect(canAddDay(gap)).toBe(true);
    expect(canAddDay(treeOf(out(blankDays(14)).map((d) => ({ day: d, sections: [] }))))).toBe(false);
  });
  it('a festival with no stored day shows its first day', () => {
    expect(daysOf(treeOf([]), '2027-01-29')).toMatchObject([{ date: '2027-01-29', offset: 0, sessions: [] }]);
  });
});

describe('passes', () => {
  const PASSES = [
    { id: 'a', name: 'Full', price: 95, currency: 'GBP', type: 'full_pass', tier: 'Friday', early_bird_price: 80, quantity: '20', sale_ends: 'x', covers_days: ['2027-01-29'] },
    { id: 'b', name: 'Old', price: '55' }, { id: 'c', name: 'Lost', price: 5, covers_days: [] },
  ];
  it('changes only the edited keys of the edited pass', () => {
    const p = passesOf(PASSES)[0];
    expect(putPass(PASSES, { ...p, price: '99.50', note: 'All in' }, 'n')).toEqual([{ ...PASSES[0], price: 99.5, description: 'All in' }, PASSES[1], PASSES[2]]);
    expect(putPass(PASSES, p, 'n')).toEqual(PASSES);
    expect(dropPass(PASSES, 'b')).toEqual([PASSES[0], PASSES[2]]);
  });
  it('a new pass sent twice under one id stays one pass', () => {
    const p = { id: 'new', name: 'Party', price: '30', early: '', currency: 'EUR', note: '', days: ['2027-01-29'] };
    const once = putPass(PASSES, p, 'n');
    expect(once.at(-1)).toEqual({ id: 'n', name: 'Party', price: 30, currency: 'EUR', covers_days: ['2027-01-29'] });
    expect(putPass(once, p, 'n')).toEqual(once);
  });
  it('only a pass whose days were taken off is flagged', () => expect(droppedPasses(PASSES)).toEqual(['Lost']));
});
