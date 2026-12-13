// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const net = vi.hoisted(() => ({ rpc: vi.fn(), pend: [] as (() => void)[], money: true }));
vi.mock('../../tickets/data', () => ({ useStripe: () => ({ state: net.money ? 'connected' : 'started' }) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => net.rpc(...a), from: () => ({ select: () => Promise.resolve({ data: [], error: null }) }) } }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [{ id: 'v1', name: 'Studio' }], isLoading: false }), venueName: (v: { id: string; name: string }[] | undefined, id: string | null) => v?.find((x) => x.id === id)?.name ?? null }));
vi.mock('../../../dates/venueOverride', () => ({ venueOverridePatch: (id: string | null) => new Promise((r) => { net.pend.push(() => r({ venue_id: id, city_id: 'c1' })); }) }));
vi.mock('../WhereSheet', () => ({
  savedLabel: () => '', venueListFor: () => undefined,
  WhereSheet: (p: { onSave: (id: string) => void }) => <button data-testid="sh-venue-pick" onClick={() => p.onSave('v2')}>pick</button>,
}));
vi.mock('../AboutSheet', () => ({ AboutSheet: (p: { onSave: (v: string | null) => void }) => <button data-testid="sh-about-empty" onClick={() => p.onSave('')}>empty</button> }));
vi.mock('../FlyerSheet', () => ({ FlyerSheet: () => null }));
vi.mock('../SessionSheetV2', () => ({
  SessionSheetV2: (p: { row: { key: string; start: string; end: string }; onDone: (r: unknown) => void }) => (
    <div><button data-testid="ses-move" onClick={() => p.onDone({ ...p.row, start: '20:00', end: p.row.end })}>move</button>
      <button data-testid="ses-same" onClick={() => p.onDone({ ...p.row })}>same</button></div>),
}));
vi.mock('../../data/sessions', () => ({ seriesTree: () => ({}) }));
vi.mock('../../../events/programmeSeriesModel', () => ({
  allItems: () => [
    { key: 'a', type: 'class', title: 'Bachata Class', start: '19:00:00', end: '21:00:00' },
    { key: 'b', type: 'party', title: 'Bachata Party', start: '21:00:00', end: '23:59:00' },
  ],
}));
import { AddDateForm, plusDays } from '../AddDateForm';
import { londonTodayKey } from '@/lib/londonDate';
import { parsePence, addDateRequest, addDateProblem } from '../../../shared/addDate';
import type { EventWorkspace } from '../../../events/eventModel';

const tomorrow = plusDays(londonTodayKey(), 1);
const T1 = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const T2 = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const passes = [{ id: '11111111-2222-3333-4444-555555555555', name: 'Entry', price: 10 }];
const ws = { series: { id: 's1', name: 'Fridays', format: 'weekly', lifecycle_status: 'live', version: 7, recurrence_rule: { freq: 'weekly' }, default_venue_id: 'v1', default_description: 'Words', passes, removed_dates: [] }, dates: [], organiserIds: ['o1'] } as unknown as EventWorkspace;
const ok = { data: { ok: true, occurrence_id: 'n1', new_version: 8, occurrence_version: 1, idempotent_replay: false }, error: null };
const one = [{ pricePence: 800, id: T1, name: 'Online', occurrenceId: null }];
const two = [...one, { pricePence: 1200, id: T2, name: 'VIP', occurrenceId: null }];
const mount = (types = one, money = true) => {
  net.money = money;
  const p = { onClose: vi.fn(), onAdded: vi.fn(), onOpenNight: vi.fn(), onBringBack: vi.fn(async () => ({ ok: true, error: null as string | null })), goSignIn: vi.fn() };
  const el = (key: number) => <QueryClientProvider client={new QueryClient()}><AddDateForm key={key} ws={ws} onSaleTypes={types} {...p} /></QueryClientProvider>;
  const r = render(el(0));
  return { p, remount: () => r.rerender(el(1)) };
};
const tap = (id: string) => fireEvent.click(screen.getByTestId(id));
const tapFirst = (id: string) => fireEvent.click(screen.getAllByTestId(id)[0]);
const type = (id: string, v: string) => fireEvent.change(screen.getByTestId(id), { target: { value: v } });
const args = (i = 0) => net.rpc.mock.calls[i][1] as { p_envelope: { idempotency_key?: string; key?: string }; p_date_commands: { kind: string; payload: Record<string, unknown> }[] };
const setPrice = (door: string, online?: string) => { tap('adf-price'); type('adp-door', door); if (online !== undefined) type(`adp-${T1}`, online); tap('adp-done'); };

beforeEach(() => { net.rpc.mockReset(); net.pend = []; sessionStorage.clear(); });
afterEach(cleanup);

describe('parsePence', () => {
  it.each([['8', 800], ['8.5', 850], ['8.50', 850], ['0.07', 7], ['19.99', 1999], ['10000', 1000000], ['£8', 800]])('%s -> %s', (t, n) => expect(parsePence(t)).toEqual({ ok: true, pence: n }));
  it.each(['', ' ', '0', '0.00', 'abc', '8.555', '-3', '1e3', '10000.01', '8,50'])('refuses %j', (t) => expect(parsePence(t).ok).toBe(false));
});

describe('request arguments', () => {
  it.each([
    ['untouched', () => {}, []],
    ['door changed', () => setPrice('12'), [{ kind: 'occurrence.set_override', payload: { passes: [{ id: '11111111-2222-3333-4444-555555555555', name: 'Entry', price: 12 }] } }]],
    ['door back to usual value', () => setPrice('10'), []],
    ['online changed', () => setPrice('10', '9.99'), [{ kind: 'ticket.night_price', payload: { ticket_type_id: T1, price_pence: 999 } }]],
    ['online equal to usual', () => setPrice('10', '8'), []],
    ['time changed', () => { tapFirst('adf-block'); tap('ses-move'); }, [{ kind: 'occurrence.set_time', payload: { new_local_start: '20:00', new_local_end: '23:59' } }]],
    ['time edit equal to usual', () => { tapFirst('adf-block'); tap('ses-same'); }, []],
  ])('%s', async (_n, act, cmds) => {
    net.rpc.mockResolvedValue(ok);
    mount();
    act();
    tap('adf-main');
    await waitFor(() => expect(net.rpc).toHaveBeenCalledTimes(1));
    expect(args().p_date_commands).toEqual(cmds);
  });
  it('request builder sends at most 10 price items', () => {
    const prices = Array.from({ length: 12 }, (_, i) => ({ ticketTypeId: `t${i}`, pence: 100 + i }));
    expect(addDateRequest({ seriesId: 's', date: tomorrow, version: 1, key: 'k', prices }).p_date_commands).toHaveLength(10);
  });
  it('two paid online tickets get one labelled field each', () => {
    mount(two);
    tap('adf-price');
    expect(screen.getByLabelText('Online (£)')).toBeTruthy();
    expect(screen.getByLabelText('VIP (£)')).toBeTruthy();
  });
  it('no online field without money or without a paid ticket', () => {
    mount(one, false); tap('adf-price');
    expect(screen.queryByTestId(`adp-${T1}`)).toBeNull();
    cleanup(); mount([{ pricePence: 0, id: T1, name: 'Free', occurrenceId: null }]); tap('adf-price');
    expect(screen.queryByTestId(`adp-${T1}`)).toBeNull();
  });
});

describe('typed money', () => {
  it.each([['', 'Enter a price'], ['0', 'more than'], ['abc', 'numbers only'], ['8.555', '2 decimal']])('%j shows a message and keeps the sheet', (v, line) => {
    mount(); tap('adf-price'); type('adp-door', v); tap('adp-done');
    expect(screen.getByTestId('adp-err-door').textContent).toContain(line);
    expect((screen.getByTestId('adp-door') as HTMLInputElement).value).toBe(v);
  });
});

describe('refusals, replay, survival', () => {
  it.each(['not_owner_or_admin', 'wrong_night', 'not_night_ticket', 'night_past', 'not_paid_ticket', 'invalid_price', 'not_found', 'invalid_payload'])('%s: plain sentence, not added, values kept', async (code) => {
    net.rpc.mockResolvedValue({ data: null, error: { message: `${code}: ticket.night_price ${T1}` } });
    const { p } = mount();
    setPrice('10', '9');
    tap('adf-main');
    await waitFor(() => expect(screen.getByTestId('adf-problem').textContent).toMatch(/^Not added\./));
    expect(addDateProblem({ message: `${code}: ticket.night_price x` }, tomorrow).line).toBe(screen.getByTestId('adf-problem').textContent);
    expect(p.onAdded).not.toHaveBeenCalled();
    expect(screen.getByTestId('adf-price').textContent).toContain('£9 online');
  });
  it('a failed send then a remount keeps price and times; the key changes after a change', async () => {
    net.rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
    const { remount } = mount();
    setPrice('12', '9'); tapFirst('adf-block'); tap('ses-move');
    tap('adf-main'); await waitFor(() => expect(net.rpc).toHaveBeenCalledTimes(1));
    await waitFor(() => expect((screen.getByTestId('adf-main') as HTMLButtonElement).disabled).toBe(false));
    remount();
    expect(screen.getByTestId('adf-price').textContent).toContain('£9 online');
    expect(screen.getAllByTestId('adf-block')[0].textContent).toContain('20:00 to 21:00');
    tap('adf-main'); await waitFor(() => expect(net.rpc).toHaveBeenCalledTimes(2));
    expect(args(1).p_date_commands).toEqual(args(0).p_date_commands);
    await waitFor(() => expect((screen.getByTestId('adf-main') as HTMLButtonElement).disabled).toBe(false));
    setPrice('13');
    tap('adf-main'); await waitFor(() => expect(net.rpc).toHaveBeenCalledTimes(3));
    expect(args(2).p_envelope).not.toEqual(args(1).p_envelope);
  });
  it('replay passes idempotent_replay on and makes no price claim of its own', async () => {
    net.rpc.mockResolvedValue({ data: { ...ok.data, idempotent_replay: true }, error: null });
    const { p } = mount();
    setPrice('10', '9'); tap('adf-main');
    await waitFor(() => expect(p.onAdded).toHaveBeenCalledWith('n1', { replay: true }));
    expect(document.body.textContent).not.toMatch(/price (was|is) set/i);
  });
  it('back to the usual price removes the changes', async () => {
    net.rpc.mockResolvedValue(ok);
    mount(); setPrice('12', '9');
    tap('adf-price'); tap('adp-back');
    expect(screen.getByTestId('adf-price').textContent).not.toContain('changed');
    tap('adf-main'); await waitFor(() => expect(net.rpc).toHaveBeenCalled());
    expect(args().p_date_commands).toEqual([]);
  });
});

describe('review fixes', () => {
  it('N1: an emptied description removes the override and reads Same as usual', async () => {
    net.rpc.mockResolvedValue(ok);
    mount(); tap('adf-about'); tap('sh-about-empty');
    expect(screen.getByTestId('adf-about').textContent).toContain('Same as usual');
    tap('adf-main'); await waitFor(() => expect(net.rpc).toHaveBeenCalled());
    expect(args().p_date_commands).toEqual([]);
  });
  it('N2: a venue save that lands after Back does not apply', async () => {
    mount(); tap('adf-venue'); tap('sh-venue-pick');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await waitFor(() => expect(screen.queryByTestId('sh-venue-pick')).toBeNull());
    net.pend.forEach((f) => f());
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByTestId('adf-venue').textContent).not.toContain('changed');
  });
});
