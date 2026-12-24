import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBatchSave } from './helpers/fakeBatch';

/** N+1 sweep 2: one request however many items, the first refusal in the single call's words, lists over a cap split. */
const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
import { groupFrom, runHeld, type HeldGroupSend, type WriteStep } from '@/modules/organiser/p3/v2/editorModel';
import { runDateCommands, saveOccurrenceProgrammes } from '@/modules/organiser/shared/selfServeApi';
import { commandErrorMessage } from '@/modules/organiser/shared/selfServeErrors';
import { cancelCommand, envelope } from '@/modules/organiser/shared/seriesCommands';
import { setNightPrices, setTicketStatuses } from '@/modules/organiser/tickets/ticketsBatch';
import { basketPromoPreview, previewBasketPromo } from '@/modules/tickets/pickerPromo';

const names = () => rpc.mock.calls.map((c) => c[0]);
beforeEach(() => { rpc.mockReset(); });

const night = (i: number, target: 'programme' | 'occurrence' = 'programme'): WriteStep => ({
  part: `Night ${i}`, target, id: `n${i}`, version: 3, order: 2,
  command: target === 'occurrence' ? cancelCommand('Venue closed') : null, ...(target === 'programme' ? { payload: [] } : {}),
});
const many = (n: number, target?: 'programme' | 'occurrence') => Array.from({ length: n }, (_, i) => night(i, target));
const single = vi.fn(async () => ({ version: 4 }));
let key = 0;
const newKey = () => `k${(key += 1)}`;
const group: HeldGroupSend = async (steps, versions, keys) => (steps[0].target === 'programme'
  ? saveOccurrenceProgrammes(steps.map((s, i) => ({ id: s.id, version: versions[i]!, sessions: [] })))
  : runDateCommands(steps.map((s, i) => envelope(s.id, versions[i], s.command!, keys[i]))));
const saved = (_f: string, a: { p_items?: unknown[]; p_envelopes?: unknown[] }) => fakeBatchSave(a.p_items ?? a.p_envelopes!, true, () => ({ data: { ok: true, version: 4, new_version: 4 } }));

describe('the editor save: many nights, one call', () => {
  it.each([['programme', 53, 1], ['programme', 61, 2], ['occurrence', 53, 1], ['occurrence', 101, 2]] as const)('%s x %i = %i call(s)', async (target, n, calls) => {
    rpc.mockImplementation(saved);
    single.mockClear();
    const r = await runHeld(many(n, target), null, 1, single, newKey, group);
    expect(r).toMatchObject({ error: null, hold: null, landed: n });
    expect(rpc.mock.calls.length + single.mock.calls.length).toBeLessThanOrEqual(calls);
  });

  it('a refused night: nothing landed, its own words, it is named first, and the retry keeps every key', async () => {
    rpc.mockImplementation((_f: string, a: { p_envelopes: { target_id: string }[] }) => fakeBatchSave(a.p_envelopes, true, (e: { target_id: string }) => (
      e.target_id === 'n2' ? { error: { code: 'P0001', message: 'version_conflict: expected 3, found 4' } } : { data: { ok: true, new_version: 4 } })));
    const r = await runHeld(many(4, 'occurrence'), null, 1, single, newKey, group);
    expect(r.landed).toBe(0);
    expect(r.failed).toEqual(['Night 2', 'Night 0', 'Night 1', 'Night 3']);
    expect(commandErrorMessage(r.error)).toBe(commandErrorMessage({ code: 'P0001', message: 'version_conflict: expected 3, found 4' }));
    const keys = () => rpc.mock.calls.at(-1)![1].p_envelopes.map((e: { idempotency_key: string }) => e.idempotency_key);
    const first = keys();
    expect(new Set(first).size).toBe(4);
    rpc.mockImplementation(saved);
    expect((await runHeld(many(4, 'occurrence'), r.hold, 1, single, newKey, group)).error).toBeNull();
    expect(keys()).toEqual(first);
  });

  it('a rule checked at commit fails the whole call: that error, nothing landed', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'P0001', message: 'daily_edit_cap' } });
    const r = await runHeld(many(3, 'occurrence'), null, 1, single, newKey, group);
    expect(r).toMatchObject({ landed: 0, error: { message: 'daily_edit_cap' } });
  });

  it('an answer that does not match the ask is never read as saved', async () => {
    rpc.mockResolvedValue({ data: { ok: true, undone: false, results: [] }, error: null });
    expect((await runHeld(many(2), null, 1, single, newKey, group)).error).toBeTruthy();
  });

  it('only the same change on different nights travels together', () => {
    expect(groupFrom([night(0), night(1), night(1), night(2)], 0)).toHaveLength(2);
    expect(groupFrom([night(0, 'occurrence'), night(1)], 0)).toHaveLength(1);
    const time = { ...night(0, 'occurrence'), command: { kind: 'occurrence.set_time', payload: {} } } as WriteStep;
    expect(groupFrom([time, { ...time, id: 'n1' }], 0)).toHaveLength(1);
  });
});

describe('ticket writes', () => {
  const ids = (n: number) => Array.from({ length: n }, (_, i) => `t${i}`);
  it('12 types are one call; 51 are split', async () => {
    rpc.mockImplementation((f: string, a: { p_ids?: string[] }) => (a.p_ids ? fakeBatchSave(a.p_ids, true, () => ({ data: { ok: true } })) : Promise.resolve({ data: { ok: true }, error: null })));
    expect((await setTicketStatuses(ids(12), 'paused')).every((i) => i.saved)).toBe(true);
    expect(names()).toEqual(['ticket_types_set_status_batch_v1']);
    rpc.mockClear();
    expect(await setTicketStatuses(ids(51), 'paused')).toHaveLength(51);
    expect(names()).toEqual(['ticket_types_set_status_batch_v1', 'ticket_type_set_status_v1']);
  });
  it('a refused price: its reason, and the fine one is not saved', async () => {
    rpc.mockImplementation((_f: string, a: { p_prices: { ticket_type_id: string }[] }) => fakeBatchSave(a.p_prices, true, (p: { ticket_type_id: string }) => (
      { data: p.ticket_type_id === 'b' ? { ok: false, reason: 'night_past' } : { ok: true } })));
    const r = await setNightPrices('n1', [{ id: 'a', pence: 900 }, { id: 'b', pence: null }]);
    expect(r.map((i) => [i.id, i.ok, i.saved, i.reason])).toEqual([['a', true, false, null], ['b', false, false, 'night_past']]);
    expect(rpc).toHaveBeenCalledWith('ticket_night_prices_set_batch_v1', { p_occurrence_id: 'n1', p_prices: [{ ticket_type_id: 'a', price_pence: 900 }, { ticket_type_id: 'b', price_pence: null }] });
  });
  it('no signal is "may be in"; a server refusal of the call is not', async () => {
    rpc.mockRejectedValue(new TypeError('Failed to fetch'));
    expect((await setTicketStatuses(['a', 'b'], 'paused')).map((i) => [i.ok, i.saved, i.lost])).toEqual([[false, false, true], [false, false, true]]);
    rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202', message: 'Could not find the function' } });
    expect((await setTicketStatuses(['a', 'b'], 'paused')).map((i) => i.lost)).toEqual([false, false]);
  });
});

describe('basket promo', () => {
  const lines = ['a', 'b', 'c'].map((typeId) => ({ typeId, quantity: 1 }));
  it('three lines are one call, and the first refusal speaks', async () => {
    rpc.mockImplementation(async (_f: string, a: { p_lines: object[] }) => ({ data: a.p_lines.map((l, i) => ({ ...l, ok: true, data: i === 1 ? { ok: false, reason: 'expired' } : { ok: true, discount: 100, total: 900 } })), error: null }));
    expect(await previewBasketPromo(lines, 'X', basketPromoPreview('s1', 'X', 'n1'))).toMatchObject({ ok: false, reason: 'expired' });
    expect(names()).toEqual(['ticket_promo_preview_batch_v1']);
  });
  it('no signal reads as network', async () => {
    rpc.mockRejectedValue(new TypeError('Failed to fetch'));
    expect(await previewBasketPromo(lines, 'X', basketPromoPreview('s1', 'X', null))).toMatchObject({ ok: false, reason: 'network' });
  });
});
