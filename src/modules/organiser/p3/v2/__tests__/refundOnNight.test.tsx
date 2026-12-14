// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { EventWorkspace } from '../../../events/eventModel';

// docs/briefs/refunds-on-night.md: the refund block on the event page's cancelled date (flag organiserRefundOnNight).
const hoisted = vi.hoisted(() => ({ refund: false }));
const rpc = vi.fn();
const invoke = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a), functions: { invoke: (...a: unknown[]) => invoke(...a) }, from: () => { throw new Error('no table read here'); } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('../../../shared/runCommands', () => ({ eventWorkspaceQueryKey: (id: string) => ['ws', id], useSendOnce: () => vi.fn(), useRunCommands: () => vi.fn() }));
vi.mock('../../../shared/selfServeApi', async (orig) => ({
  ...((await orig()) as object),
  dateDetailQueryKey: (id: string) => ['d', id], occurrenceProgrammeQueryKey: (id: string) => ['p', id],
  runOccurrenceCommand: vi.fn(), saveOccurrenceProgramme: vi.fn(), fetchDateDetail: () => new Promise(() => undefined),
  fetchOccurrenceProgramme: async () => ({ occurrenceId: 'a', seriesId: 's1', occurrenceDate: '2026-12-04', version: 1, editable: true, notEditableReason: null, sessions: [], sessionPeople: [] }),
}));
vi.mock('../ClassInvites', async (orig) => ({ ...((await orig()) as object), fetchUnclaimedTeachers: async () => [] }));
vi.mock('../../../screens/CancelEventSheet', () => ({ useCancelReasons: () => ({ data: undefined, isError: false, refetch: () => undefined }) }));
vi.mock('../../../events/eventsApi', () => ({ useOrganiserHome: () => ({ data: undefined }) }));
vi.mock('../../../shared/publicVenues', () => ({ useVenueOptions: () => ({ data: [] }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...((await orig()) as object), londonTodayKey: () => '2026-12-01' }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = (await orig()) as { flags: Record<string, unknown> };
  const on = new Set(['organiserMatchEventPage', 'organiserTicketing', 'organiserCancelRefund']);
  const flags = new Proxy(m.flags, { get: (t, k) => (k === 'organiserRefundOnNight' ? hoisted.refund : on.has(k as string) ? true : t[k as string]) });
  return { ...m, flags };
});
import { NightBody } from '../NightBody';

const mk = (id = 'a') => ({ id, occurrence_date: '2026-12-04', lifecycle_status: 'cancelled', has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0, version: 1 });
const ws = { series: { id: 's1', format: 'recurring', name: 'Fridays', lifecycle_status: 'live', slug: 'fridays' }, dates: [mk()] } as unknown as EventWorkspace;
const order = (id: string, name: string | null, pence: number, extra: Partial<{ refunded: boolean; mixed_nights: boolean; tickets: number }> = {}) =>
  ({ order_id: id, first_name: name, tickets: extra.tickets ?? 1, remaining_pence: pence, refunded: extra.refunded ?? false, mixed_nights: extra.mixed_nights ?? false });
/** Prod shape of organiser_night_refund_summary_v1. */
const plan = (o: ReturnType<typeof order>[], free = 0) => {
  const open = o.filter((x) => !x.refunded && !x.mixed_nights && x.remaining_pence > 0);
  return { ok: true, night_cancelled: true, orders_to_refund: open.length, pence_to_refund: open.reduce((s, x) => s + x.remaining_pence, 0), free_orders_to_end: free, orders: o };
};
const TWO = plan([order('o1', 'Ana', 1200, { tickets: 2 }), order('o2', 'Ben', 600, { mixed_nights: false })]);
const ok = (data: unknown) => Promise.resolve({ data, error: null });

const wsOne = { ...ws, series: { ...ws.series, format: 'one_off' } } as unknown as EventWorkspace;
const body = (soldCount: number, id = 'a', w: EventWorkspace = ws) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const el = (d: string) => (
    <QueryClientProvider client={qc}><MemoryRouter>
      <NightBody ws={w} date={mk(d) as never} onSave={vi.fn() as never} onBack={vi.fn()} soldCount={soldCount} onCancelNight={vi.fn()} onBringBack={vi.fn()}>
        <p data-testid="tiles">sold tiles</p>
        {w !== ws && <p data-testid="one-off-rows">one-off rows</p>}
      </NightBody>
    </MemoryRouter></QueryClientProvider>
  );
  const r = render(el(id));
  return { rerender: (d: string) => r.rerender(el(d)) };
};
afterEach(() => { cleanup(); hoisted.refund = false; rpc.mockReset(); invoke.mockReset(); });

describe('refunds on night: flag off', () => {
  it.each([0, 3])('cancelled date as today (sold %i), no refund read', async (sold) => {
    body(sold);
    expect(screen.getByTestId('cancel-area')).toBeTruthy();
    expect(!!screen.queryByTestId('tiles')).toBe(sold > 0);
    expect(screen.queryByTestId('r4-refund')).toBeNull();
    await new Promise((r) => setTimeout(r, 20));
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('refunds on night: flag on', () => {
  it('owner with orders: line, button with amount, rows, foot, no tiles', async () => {
    hoisted.refund = true; rpc.mockReturnValue(ok(TWO));
    body(3);
    expect((await screen.findByTestId('r4-refund-line')).textContent).toBe('2 orders to refund, £18');
    expect(rpc).toHaveBeenCalledWith('organiser_night_refund_summary_v1', { p_event_series_id: 's1', p_occurrence_id: 'a' });
    expect(screen.getByTestId('r4-refund-all').textContent).toBe('Refund all £18');
    expect(screen.queryByTestId('r4-refund-title')).toBeNull();
    expect(screen.getAllByTestId('r4-refund-row').map((r) => r.textContent)).toEqual(['Ana2 tickets, £12Refund', 'Ben1 ticket, £6Refund']);
    expect(screen.getByTestId('r4-refund-foot').textContent).toBe('All 2 orders show here.');
    expect(screen.queryByTestId('tiles')).toBeNull();
  });
  it.each([
    ['manager (not allowed)', { ok: false, reason: 'not_allowed' }],
    ['no paid orders', { ok: true, night_cancelled: true, orders_to_refund: 0, pence_to_refund: 0, free_orders_to_end: 0, orders: [] }],
  ])('%s: tiles as before, no block', async (_n, answer) => {
    hoisted.refund = true; rpc.mockReturnValue(ok(answer));
    body(3);
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByTestId('tiles')).toBeTruthy();
    expect(screen.queryByTestId('r4-refund')).toBeNull();
  });
  it('still loading: tiles as before', () => {
    hoisted.refund = true; rpc.mockReturnValue(new Promise(() => undefined));
    body(3);
    expect(screen.getByTestId('tiles')).toBeTruthy();
  });
  it('soldCount 0 with refunded orders: still lists, one order foot', async () => {
    hoisted.refund = true; rpc.mockReturnValue(ok(plan([order('o1', 'Ana', 0, { refunded: true })])));
    body(0);
    expect((await screen.findByTestId('r4-refund-done')).textContent).toBe('Refunded');
    expect(screen.queryByTestId('r4-refund-all')).toBeNull();
    expect(screen.getByTestId('r4-refund-foot').textContent).toBe('All 1 order shows here.');
  });
  it('refund all: the same arguments as the old block, double tap sends once, green note and no line after', async () => {
    hoisted.refund = true;
    rpc.mockReturnValueOnce(ok(TWO)).mockReturnValue(ok(plan([order('o1', 'Ana', 0, { refunded: true, tickets: 2 }), order('o2', 'Ben', 0, { refunded: true })])));
    let done!: (v: unknown) => void;
    invoke.mockReturnValue(new Promise((r) => { done = r; }));
    body(3);
    fireEvent.click(await screen.findByTestId('r4-refund-all'));
    expect(screen.getByText('Refund 2 orders, £18?')).toBeTruthy();
    fireEvent.click(screen.getByTestId('r4-refund-go'));
    fireEvent.click(screen.getByTestId('r4-refund-go'));
    done({ data: { ok: true, refunded_count: 2, failed_count: 0, free_ended: 0, free_failed: false, results: [{ order_id: 'o1', ok: true }, { order_id: 'o2', ok: true }] }, error: null });
    expect((await screen.findByTestId('r4-refund-said')).textContent).toBe('2 orders refunded.');
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith('ticket-refund-night', { body: { series: 's1', occurrence: 'a', expected_pence: 1800, expected_orders: 2 } });
    expect(screen.getByTestId('r4-refund-said').className).toBe('rn-ok');
    await waitFor(() => expect(screen.queryByTestId('r4-refund-line')).toBeNull());
    expect(screen.queryByTestId('r4-refund-all')).toBeNull();
    expect(screen.queryByText('Nothing left to refund.')).toBeNull();
  });
  it('unsure answer: a neutral/error note, never green', async () => {
    hoisted.refund = true; rpc.mockReturnValue(ok(TWO));
    invoke.mockReturnValue(Promise.resolve({ data: null, error: { message: 'Failed to fetch' } }));
    body(3);
    fireEvent.click((await screen.findAllByTestId('r4-refund-one'))[0]);
    fireEvent.click(screen.getByTestId('r4-refund-go'));
    const said = await screen.findByTestId('r4-refund-said');
    expect(said.className).toBe('rn-err');
    expect(invoke).toHaveBeenCalledWith('ticket-refund', { body: { order_id: 'o1' } });
  });
  it('error: error line with Try again, and the tiles stay', async () => {
    hoisted.refund = true; rpc.mockReturnValue(Promise.resolve({ data: null, error: { message: 'x' } }));
    body(3);
    expect((await screen.findByTestId('r4-refund-error', {}, { timeout: 4000 })).textContent).toContain('Try again');
    expect(screen.getByTestId('tiles')).toBeTruthy();
  });
  it('keyed by date: an open sheet does not carry to another date', async () => {
    hoisted.refund = true; rpc.mockReturnValue(ok(TWO));
    const b = body(3);
    fireEvent.click(await screen.findByTestId('r4-refund-all'));
    expect(screen.getByTestId('r4-refund-sheet')).toBeTruthy();
    b.rerender('b');
    expect(screen.queryByTestId('r4-refund-sheet')).toBeNull();
  });
});

// docs/briefs/refunds-on-night-fix.md (review findings on PR #3227)
describe('refunds on night: review fixes', () => {
  it('one-off cancelled date with a paid order keeps the one-off rows (and tiles) under the block', async () => {
    hoisted.refund = true; rpc.mockReturnValue(ok(TWO));
    body(3, 'a', wsOne);
    expect(await screen.findByTestId('r4-refund-line')).toBeTruthy();
    expect(screen.getByTestId('one-off-rows')).toBeTruthy();
    expect(screen.getAllByTestId('tiles')).toHaveLength(1);
    expect(screen.getByTestId('r4-refund-foot').textContent).toBe('All 2 orders show here.');
  });
  it('one-off, manager: rows drawn once, no block', async () => {
    hoisted.refund = true; rpc.mockReturnValue(ok({ ok: false, reason: 'not_allowed' }));
    body(3, 'a', wsOne);
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getAllByTestId('one-off-rows')).toHaveLength(1);
    expect(screen.queryByTestId('r4-refund')).toBeNull();
  });
  it('weekly date with paid and free sales: tiles stay once under the block, foot says paid', async () => {
    hoisted.refund = true; rpc.mockReturnValue(ok({ ...TWO, free_orders_to_end: 1 }));
    body(5);
    expect((await screen.findByTestId('r4-refund-foot')).textContent).toBe('All 2 paid orders show here.');
    expect(screen.getAllByTestId('tiles')).toHaveLength(1);
  });
  it('one paid order and free sales: singular paid foot', async () => {
    hoisted.refund = true; rpc.mockReturnValue(ok(plan([order('o1', 'Ana', 600)], 1)));
    body(2);
    expect((await screen.findByTestId('r4-refund-foot')).textContent).toBe('All 1 paid order shows here.');
    expect(screen.getByTestId('tiles')).toBeTruthy();
  });
  it('a refunded order plus one free order: tiles stay, foot says paid', async () => {
    // sold counts paid orders only (1), the list also holds the refunded one (2 tickets): free guests must still show
    hoisted.refund = true; rpc.mockReturnValue(ok(plan([order('o1', 'Ana', 0, { refunded: true }), order('o2', 'Ben', 600)], 1)));
    body(2);
    expect((await screen.findByTestId('r4-refund-foot')).textContent).toBe('All 2 paid orders show here.');
    expect(screen.getAllByTestId('tiles')).toHaveLength(1);
  });
  it('no free order: unchanged (no tiles, plain foot), whatever the ticket counts', async () => {
    hoisted.refund = true; rpc.mockReturnValue(ok(TWO));
    body(3);
    expect((await screen.findByTestId('r4-refund-foot')).textContent).toBe('All 2 orders show here.');
    expect(screen.queryByTestId('tiles')).toBeNull();
    cleanup();
    rpc.mockReturnValue(ok(plan([{ ...order('o1', 'Ana', 600), tickets: null as unknown as number }])));
    body(9);
    expect((await screen.findByTestId('r4-refund-foot')).textContent).toBe('All 1 order shows here.');
    expect(screen.queryByTestId('tiles')).toBeNull();
  });
  it('refunded row prints the ticket count only, no £0', async () => {
    hoisted.refund = true; rpc.mockReturnValue(ok(plan([order('o1', 'Ana', 0, { refunded: true }), order('o2', 'Ben', 600, { tickets: 2 })])));
    body(3);
    const rows = await screen.findAllByTestId('r4-refund-row');
    expect(rows.map((r) => r.textContent)).toEqual(['Ana1 ticketRefunded', 'Ben2 tickets, £6Refund']);
    expect(rows[0].textContent).not.toContain('£0');
  });
  it('per-order refund success: green note, the order reads Refunded after the re-read', async () => {
    hoisted.refund = true;
    rpc.mockReturnValueOnce(ok(TWO)).mockReturnValue(ok(plan([order('o1', 'Ana', 0, { refunded: true, tickets: 2 }), order('o2', 'Ben', 600)])));
    invoke.mockReturnValue(Promise.resolve({ data: { ok: true }, error: null }));
    body(3);
    fireEvent.click((await screen.findAllByTestId('r4-refund-one'))[0]);
    expect(screen.getByText('Refund Ana, £12?')).toBeTruthy();
    fireEvent.click(screen.getByTestId('r4-refund-go'));
    const said = await screen.findByTestId('r4-refund-said');
    expect(said.textContent).toBe('Ana refunded.');
    expect(said.className).toBe('rn-ok');
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith('ticket-refund', { body: { order_id: 'o1' } });
    await waitFor(() => expect(screen.getAllByTestId('r4-refund-row')[0].textContent).toBe('Ana2 ticketsRefunded'));
    expect(screen.getByTestId('r4-refund-line').textContent).toBe('1 order to refund, £6');
  });
  it('after a good Refund all, no old line or red button while the list is re-read', async () => {
    hoisted.refund = true;
    let reread!: (v: unknown) => void;
    rpc.mockReturnValueOnce(ok(TWO)).mockReturnValue(new Promise((r) => { reread = r; }));
    invoke.mockReturnValue(Promise.resolve({ data: { ok: true, refunded_count: 2, failed_count: 0, free_ended: 0, free_failed: false, results: [{ order_id: 'o1', ok: true }, { order_id: 'o2', ok: true }] }, error: null }));
    body(3);
    fireEvent.click(await screen.findByTestId('r4-refund-all'));
    fireEvent.click(screen.getByTestId('r4-refund-go'));
    expect((await screen.findByTestId('r4-refund-said')).textContent).toBe('2 orders refunded.');
    await waitFor(() => expect(rpc).toHaveBeenCalledTimes(2));
    expect(screen.queryByTestId('r4-refund-line')).toBeNull();
    expect(screen.queryByTestId('r4-refund-all')).toBeNull();
    reread(ok(plan([order('o1', 'Ana', 0, { refunded: true, tickets: 2 }), order('o2', 'Ben', 0, { refunded: true })])).then((x) => x));
  });
});
