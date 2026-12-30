// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EventWorkspace } from '../../../events/eventModel';
import { coursePriceDraftKey, coursePriceSave, coursePriceStart, coursePriceView, writeCoursePriceDraft } from '../coursePriceModel';
import { priceBoxWords } from '../CoursePricePage';
import { ownerPassesFromStored } from '../../../shared/seriesCommands';
import { priceRows, pricesCommand, pricesLock, toPass } from '../../../events/seriesExtras';
import { parseWorkspace } from '../../../shared/seriesModel';
import { commandErrorMessage } from '../../../shared/selfServeErrors';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';
const IDS = { course: '44444444-4444-4444-8444-444444444444', one_class: '55555555-5555-4555-8555-555555555555' };
const NOW = '2027-01-20T10:00:00Z';
const day = (i: number) => new Date(Date.UTC(2027, 0, 5 + i * 7)).toISOString().slice(0, 10);
const dates = (n: number, extra: (i: number) => object = () => ({})) => Array.from({ length: n }, (_, i) => ({
  id: `o${i}`, occurrence_date: day(i), lifecycle_status: 'scheduled', materialised_start_utc: `${day(i)}T19:00:00+00:00`, block_no: null, ...extra(i),
})).reverse(); // the workspace read is newest first
const ws = (series: object = {}, d: unknown[] = dates(8)) => ({ series: { id: 's1', name: 'Beginners', format: 'course', version: 3, passes: [], ...series }, dates: d, program: [] }) as unknown as EventWorkspace;
const one = { id: A, name: 'One class', price: 9.5, currency: 'GBP', kind: 'one_class' };
const whole = { id: B, name: 'Whole course', price: 64, currency: 'GBP', kind: 'course' };
const entry = { id: C, name: 'Shoes', price: 5 };
const save = (w: EventWorkspace, patch: object) => { const v = coursePriceView(w, NOW); return coursePriceSave(w, v, { ...v.saved, ...patch }, IDS); };
afterEach(() => { vi.restoreAllMocks(); writeCoursePriceDraft('s1', null); });

describe('from the workspace', () => {
  it('counts the current run oldest first, cancelled classes left out', () => {
    const v = coursePriceView(ws({}, dates(5, (i) => (i === 1 ? { lifecycle_status: 'cancelled' } : {}))), NOW);
    expect(v.classDates).toEqual(['Tue 5 Jan', 'Tue 19 Jan', 'Tue 26 Jan', 'Tue 2 Feb']);
    expect(v.nextClass).toBe(3);
  });
  it('a second run starts again at class 1; a finished course has no next class', () => {
    const v = coursePriceView(ws({}, dates(6, (i) => ({ block_no: i < 3 ? null : 2 }))), NOW);
    expect([v.classDates.length, v.nextClass, v.classDates[0]]).toEqual([3, 1, 'Tue 26 Jan']);
    expect(coursePriceView(ws({}, dates(2)), NOW).nextClass).toBeNull();
    expect(coursePriceView(ws({}, []), NOW)).toMatchObject({ classDates: [], nextClass: null });
  });
  it('a class later today is still the next one', () => {
    expect(coursePriceView(ws(), '2027-01-19T18:59:00Z').nextClass).toBe(3);
    expect(coursePriceView(ws(), '2027-01-19T19:01:00Z').nextClass).toBe(4);
  });
  it('nothing typed is empty, never 0; 0 is kept as 0', () => {
    expect(coursePriceView(ws({ passes: null }), NOW).saved).toEqual({ course: '', oneClass: '', late: 'unset', upTo: 2 });
    const free = coursePriceView(ws({ passes: [{ ...whole, price: 0 }] }), NOW);
    expect(free.saved.course).toBe('0');
    expect(priceBoxWords(free.saved, null)).toEqual({ m: 'Free course', s: 'Booked with you' });
  });
  it('the two box lines', () => {
    const v = coursePriceView(ws({ passes: [one, whole], default_ticket_url: 'https://x.test' }), NOW);
    expect(priceBoxWords(v.saved, v.link)).toEqual({ m: '\u00a364 course \u00b7 \u00a39.50 one class', s: 'Booked on your link' });
    expect(priceBoxWords(coursePriceView(ws(), NOW).saved, null).m).toBe('Add the price');
  });
  it('a list the team shaped is locked, its course price still shown', () => {
    const v = coursePriceView(ws({ passes: [{ ...whole, tier: 'gold' }] }), NOW);
    expect([v.locked, v.saved.course]).toEqual([true, '64']);
  });
  it('up to the last class or past it shows as any, up to class 1 as no', () => {
    const late = (up_to: number) => coursePriceView(ws({ late_join: { rule: 'upto', up_to } }), NOW).saved.late;
    expect([late(1), late(2), late(7), late(8), late(12)]).toEqual(['no', 'upto', 'upto', 'any', 'any']);
  });
  it('the workspace read carries late_join and signup_rule', () => {
    const s = parseWorkspace({ series: { series: { id: 's1', late_join: { rule: 'any' }, signup_rule: 'drop_in' } } }).series;
    expect([s.late_join, s.signup_rule]).toEqual([{ rule: 'any' }, 'drop_in']);
  });
});

describe('back to one series.upsert', () => {
  it('new prices: one class first, numbers, each with its kind; entries without a kind kept', () => {
    const r = save(ws({ passes: [entry] }), { course: ' 64 ', oneClass: '9.50', late: 'upto', upTo: 3 });
    expect(r?.command).toEqual({ kind: 'series.upsert', payload: { name: 'Beginners', late_join: { rule: 'upto', up_to: 3 }, default_passes: [
      { id: IDS.one_class, name: 'One class', price: 9.5, currency: 'GBP', kind: 'one_class' },
      { id: IDS.course, name: 'Whole course', price: 64, currency: 'GBP', kind: 'course' }, entry,
    ] } });
    expect(r?.before).toEqual({ name: 'Beginners', default_passes: [entry], late_join: null });
  });
  it('ids of existing entries stay; an emptied price removes its entry', () => {
    expect(save(ws({ passes: [one, whole] }), { course: '70' })?.command.payload.default_passes).toEqual([one, { ...whole, price: 70 }]);
    expect(save(ws({ passes: [one, whole] }), { oneClass: ' ' })?.command.payload.default_passes).toEqual([whole]);
    expect(save(ws({ passes: [whole] }), { course: '' })?.command.payload.default_passes).toEqual([]);
  });
  it('what was saved reads back as what was typed', () => {
    const r = save(ws(), { course: '64', oneClass: '0', late: 'upto', upTo: 4 })!;
    const back = coursePriceView(ws({ passes: r.command.payload.default_passes, late_join: r.command.payload.late_join }), NOW);
    expect(back.saved).toEqual({ course: '64', oneClass: '0', late: 'upto', upTo: 4 });
  });
  it('an untouched page sends nothing, also for a rule past the last class; a price edit keeps that rule', () => {
    const w = ws({ passes: [one, whole], late_join: { rule: 'upto', up_to: 12 } });
    expect(save(w, {})).toBeNull();
    expect(save(w, { course: '64.00' })).toBeNull();
    expect(save(w, { course: '70' })?.command.payload.late_join).toEqual({ rule: 'upto', up_to: 12 });
    expect(save(w, { late: 'no' })?.command.payload.late_join).toEqual({ rule: 'no' });
  });
  it('drop-in: late_join is not sent, so a stored rule stays, and it is never shown', () => {
    const w = ws({ signup_rule: 'drop_in', late_join: { rule: 'any' } });
    expect(coursePriceView(w, NOW).saved.late).toBe('unset');
    expect(save(w, { oneClass: '10' })?.command.payload).not.toHaveProperty('late_join');
  });
  it('locked: only the late rule goes, never the price list', () => {
    const p = save(ws({ passes: [{ ...whole, tier: 'gold' }] }), { late: 'any' })!.command.payload;
    expect(p).toEqual({ name: 'Beginners', late_join: { rule: 'any' } });
  });
});

describe('kind survives the other writers', () => {
  it('ownerPassesFromStored keeps it and refuses what the server would', () => {
    expect(ownerPassesFromStored([one, whole, entry])).toEqual([one, whole, entry]);
    for (const bad of [{ ...whole, kind: 'x' }, { ...whole, price: null }, { ...whole, price: 1000 }]) expect(ownerPassesFromStored([bad])).toBeNull();
    expect(ownerPassesFromStored([whole, { ...whole, id: A }])).toBeNull();
  });
  it('the price list rows keep it; an emptied kind price is never sent as null with a kind', () => {
    const w = ws({ passes: [one, whole] });
    expect(pricesLock(w)).toBeNull();
    expect(priceRows(w).map(toPass)).toEqual([one, whole]);
    expect(pricesCommand(w, priceRows(w))).toBeNull();
    expect(toPass({ ...priceRows(w)[1], price: '' })).not.toHaveProperty('kind');
  });
});

describe('the draft', () => {
  const typed = { course: 'sixty', oneClass: '', late: 'no' as const, upTo: 2 };
  it('comes back as typed after a reload, and clears', () => {
    localStorage.setItem(coursePriceDraftKey('s1'), JSON.stringify({ ...typed, base: coursePriceView(ws(), NOW).saved }));
    expect(coursePriceStart('s1', coursePriceView(ws(), NOW))).toEqual(typed);
    writeCoursePriceDraft('s1', null);
    expect(localStorage.getItem(coursePriceDraftKey('s1'))).toBeNull();
    expect(coursePriceStart('s1', coursePriceView(ws(), NOW)).course).toBe('');
  });
  it('a draft typed over an older saved price is dropped, never saved over the newer one', () => {
    writeCoursePriceDraft('s1', typed, coursePriceView(ws(), NOW).saved);
    const newer = coursePriceView(ws({ passes: [{ ...whole, price: 70 }] }), NOW);
    expect(coursePriceStart('s1', newer)).toEqual(newer.saved);
  });
  it('blocked storage and a broken draft do not break the page', () => {
    localStorage.setItem(coursePriceDraftKey('s1'), '{"course":4}');
    expect(coursePriceStart('s1', coursePriceView(ws(), NOW)).course).toBe('');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    writeCoursePriceDraft('s1', typed, coursePriceView(ws(), NOW).saved);
    expect(coursePriceStart('s1', coursePriceView(ws(), NOW)).course).toBe('sixty');
  });
  it('team-set prices and the hidden late question are never taken from a draft', () => {
    const changed = ws({ passes: [{ ...whole, tier: 1 }], signup_rule: 'drop_in' });
    writeCoursePriceDraft('s1', typed, coursePriceView(changed, NOW).saved);
    expect(coursePriceStart('s1', coursePriceView(changed, NOW))).toEqual({ course: '64', oneClass: '', late: 'unset', upTo: 2 });
  });
});

it('server refusals read as plain words', () => {
  const say = (message: string) => commandErrorMessage({ code: 'P0001', message });
  expect(say('permission_denied: series.upsert default_passes course and one_class price must be a number from 0 to 999 with at most 2 decimals')).toMatch(/^Type a price from 0 to 999/);
  expect(say('invalid_payload: late_join must be null, rule no, rule any, or rule upto with up_to from 1 to 200')).toMatch(/^The late joining choice/);
  expect(say('invalid_payload: late_join is for a course')).toMatch(/^Only a course/);
});
