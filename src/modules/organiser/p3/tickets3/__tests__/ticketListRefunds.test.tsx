// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';

// docs/briefs/refunds-on-list.md: a refund button per cancelled date under the tickets list (flag organiserRefundOnList).
const h = vi.hoisted(() => ({ rpc: vi.fn(), invoke: vi.fn(), fl: {} as Record<string, boolean>, ws: null as unknown }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const actual = await orig<{ flags: Record<string, unknown> }>();
  return { ...actual, flags: new Proxy(actual.flags, { get: (t, k: string) => (k in h.fl ? h.fl[k] : t[k]) }) };
});
const q: Record<string, unknown> = {};
Object.assign(q, {
  select: () => q, eq: () => q, order: () => q, in: () => q,
});
const TYPES = async () => ({
  data: [{ id: 't1', event_series_id: 's1', occurrence_id: null, name: 'General', price_pence: 1000, capacity: 50, reserved: 0, sales_open_at: null, sales_close_at: null, status: 'on_sale', manual_sold_out: false }],
  error: null,
});
vi.mock('@/integrations/supabase/client', async () => {
  const { withBatches } = await import('../../../../../../tests/helpers/batchRpcFake');
  return { supabase: { rpc: withBatches((...a: unknown[]) => h.rpc(...a)), functions: { invoke: (...a: unknown[]) => h.invoke(...a) }, from: () => q, auth: {} } };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'me' } }) }));
vi.mock('@/lib/londonDate', async (orig) => ({ ...(await orig<object>()), londonTodayKey: () => '2026-12-14' }));
vi.mock('../../screens/EventPage', async (orig) => ({
  ...(await orig<object>()),
  WorkspaceGate: ({ children }: { children: (w: unknown) => ReactNode }) => <>{children(h.ws)}</>,
}));
import { TicketList } from '../TicketList';

const d = (id: string, day: string, status = 'cancelled') => ({ id, occurrence_date: day, lifecycle_status: status, version: 1, has_override: false, override_keys: [], session_overrides_count: 0, added_sessions_count: 0 });
const DATES = [d('fut', '2026-12-19'), d('past', '2026-12-05'), d('old', '2026-10-01'), d('live', '2026-12-26', 'scheduled')];
const order = (id: string, pence: number, refunded = false) => ({ order_id: id, first_name: id, tickets: 1, remaining_pence: refunded ? 0 : pence, refunded, mixed_nights: false });
/** Prod shape of organiser_night_refund_summary_v1. */
const plan = (o: ReturnType<typeof order>[]) => {
  const open = o.filter((x) => !x.refunded && x.remaining_pence > 0);
  return { ok: true, night_cancelled: true, orders_to_refund: open.length, pence_to_refund: open.reduce((s, x) => s + x.remaining_pence, 0), free_orders_to_end: 0, orders: o };
};
const NINE = plan(Array.from({ length: 9 }, (_, i) => order(`n${i}`, i === 0 ? 4000 : 1000)));
const ONE = plan([order('a', 1000)]);
let summaries: Record<string, unknown> = {};
const refundReads = () => h.rpc.mock.calls.filter((c) => c[0] === 'organiser_night_refund_summary_v1');

function GoBack() { const nav = useNavigate(); return <button type="button" data-testid="phone-back" onClick={() => nav(-1)}>phone back</button>; }
function at() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/start', '/t']} initialIndex={1}><GoBack />
    <Routes><Route path="/t" element={<TicketList />} /><Route path="/start" element={<p data-testid="start">start</p>} /></Routes>
  </MemoryRouter></QueryClientProvider>);
}

beforeEach(() => {
  q.range = TYPES;
  h.fl = { organiserTicketing: true, organiserCancelRefund: true, organiserRefundOnList: true, organiserMatchStates: false, organiserMatchEventPage: false, ticketEarlyBird: false };
  h.ws = { series: { id: 's1', name: 'Ritmo Fridays', lifecycle_status: 'live', version: 1 }, dates: DATES, organiserIds: ['org-1'] };
  summaries = { fut: NINE, past: ONE, old: ONE };
  h.rpc.mockReset().mockImplementation(async (fn: string, args: Record<string, string>) => {
    if (fn === 'organiser_night_refund_summary_v1') {
      const s = summaries[args.p_occurrence_id];
      return s instanceof Error ? { data: null, error: s } : { data: s, error: null };
    }
    if (fn === 'ticket_sales_summary_v2') return { data: { ok: true, money_visible: false, ticket_types: [] }, error: null };
    return { data: null, error: null };
  });
  h.invoke.mockReset();
});
afterEach(cleanup);

describe('tickets list refund rows', () => {
  it('flag off: no refund read, no rows, the cards as before', async () => {
    h.fl.organiserRefundOnList = false;
    at();
    await screen.findByTestId('tix3-card-t1');
    await new Promise((r) => setTimeout(r, 20));
    expect(refundReads()).toHaveLength(0);
    expect(screen.queryByTestId('tix3-refunds')).toBeNull();
  });
  it('needs organiserCancelRefund too', async () => {
    h.fl.organiserCancelRefund = false;
    at();
    await screen.findByTestId('tix3-card-t1');
    await new Promise((r) => setTimeout(r, 20));
    expect(refundReads()).toHaveLength(0);
  });
  it('owner: one button per cancelled date with its own count; past date in the lookback listed, older not read', async () => {
    at();
    const fut = await screen.findByTestId('tix3-refund-open-fut');
    expect(fut.textContent).toBe('9 orders to refund, £120');
    expect(screen.getByTestId('tix3-refund-open-past').textContent).toBe('1 order to refund, £10');
    expect(screen.getByTestId('tix3-refund-fut').textContent).toContain('This date is cancelled');
    expect(screen.queryByTestId('tix3-refund-open-old')).toBeNull();
    expect(refundReads().map((c) => c[1].p_occurrence_id).sort()).toEqual(['fut', 'past']);
  });
  it('manager (not_allowed) and nothing left to refund draw nothing', async () => {
    summaries = { fut: { ok: false, reason: 'not_allowed' }, past: plan([order('a', 1000, true)]) };
    at();
    await screen.findByTestId('tix3-card-t1');
    await waitFor(() => expect(refundReads()).toHaveLength(2));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId('tix3-refunds')).toBeNull();
  });
  it('rows show with no tickets and on an ended event', async () => {
    q.range = async () => ({ data: [], error: null });
    h.ws = { ...(h.ws as object), series: { id: 's1', name: 'R', lifecycle_status: 'ended', version: 1 } };
    at();
    expect(await screen.findByTestId('tix3-refund-open-fut')).toBeTruthy();
    expect(screen.getByTestId('tix3-empty')).toBeTruthy();
  });
  it('a read error is one line with Retry, not one per date (R4NightRefund\u2019s own retry: 1 runs first)', async () => {
    summaries = { fut: new Error('x'), past: new Error('y') };
    at();
    expect((await screen.findByTestId('tix3-refunds-error', {}, { timeout: 4000 })).textContent).toContain('Refunds didn’t load.');
    expect(screen.getAllByTestId('tix3-refunds-error')).toHaveLength(1);
    summaries = { fut: NINE, past: ONE };
    fireEvent.click(screen.getByTestId('tix3-refunds-retry'));
    expect(await screen.findByTestId('tix3-refund-open-fut', {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.queryByTestId('tix3-refunds-error')).toBeNull();
  }, 10000);
  it('tap opens that date only; Back and phone Back return; refund all removes the button', async () => {
    at();
    fireEvent.click(await screen.findByTestId('tix3-refund-open-fut'));
    expect(screen.getByTestId('tix3-refund-title').textContent).toBe('Saturday 19 December');
    expect(screen.queryByTestId('tix3-page')).toBeNull();
    expect((await screen.findByTestId('r4-refund-line')).textContent).toBe('9 orders to refund, £120');
    expect(screen.getAllByTestId('r4-refund-row')).toHaveLength(9);
    fireEvent.click(screen.getByTestId('tix3-refund-back'));
    expect(await screen.findByTestId('tix3-refund-open-fut')).toBeTruthy();
    fireEvent.click(screen.getByTestId('tix3-refund-open-past'));
    expect(screen.getAllByTestId('r4-refund-row')).toHaveLength(1);
    fireEvent.click(screen.getByTestId('phone-back'));
    expect(await screen.findByTestId('tix3-page')).toBeTruthy();
    // refund all on the future date: the server then answers nothing left, and the list drops its button
    fireEvent.click(screen.getByTestId('tix3-refund-open-fut'));
    h.invoke.mockResolvedValue({ data: { ok: true, results: Array.from({ length: 9 }, (_, i) => ({ order_id: `n${i}`, ok: true })), free_failed: false }, error: null });
    fireEvent.click(await screen.findByTestId('r4-refund-all'));
    summaries.fut = plan(Array.from({ length: 9 }, (_, i) => order(`n${i}`, 1000, true)));
    fireEvent.click(screen.getByTestId('r4-refund-go'));
    await waitFor(() => expect(h.invoke).toHaveBeenCalledWith('ticket-refund-night', { body: { series: 's1', occurrence: 'fut', expected_pence: 12000, expected_orders: 9 } }));
    await waitFor(() => expect(screen.getAllByTestId('r4-refund-done')).toHaveLength(9));
    fireEvent.click(screen.getByTestId('tix3-refund-back'));
    await screen.findByTestId('tix3-refund-open-past');
    await waitFor(() => expect(screen.queryByTestId('tix3-refund-open-fut')).toBeNull());
  });
  it('five cancelled dates with orders: five buttons on the list', async () => {
    const days = ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
    h.ws = { ...(h.ws as object), dates: days.map((x, i) => d(`c${i}`, x)) };
    summaries = Object.fromEntries(days.map((_, i) => [`c${i}`, ONE]));
    at();
    await screen.findByTestId('tix3-refund-open-c0');
    for (let i = 0; i < 5; i++) expect(screen.getByTestId(`tix3-refund-open-c${i}`)).toBeTruthy();
    expect(screen.getAllByTestId(/^tix3-refund-open-/)).toHaveLength(5);
  });
  it('an opened date with paid orders and free orders to end shows the block, not the nothing line', async () => {
    summaries.past = { ...ONE, free_orders_to_end: 2 };
    at();
    fireEvent.click(await screen.findByTestId('tix3-refund-open-past'));
    expect(await screen.findByTestId('r4-refund-all')).toBeTruthy();
    expect(screen.queryByTestId('tix3-refund-nothing')).toBeNull();
  });
  it('an opened date with nothing left to refund says so', async () => {
    at();
    await screen.findByTestId('tix3-refund-open-past');
    summaries.past = plan([]); // the re-read on opening finds nothing at all
    fireEvent.click(screen.getByTestId('tix3-refund-open-past'));
    expect((await screen.findByTestId('tix3-refund-nothing')).textContent).toBe('Nothing to refund for this date.');
    expect(screen.getByTestId('tix3-refund-back')).toBeTruthy();
  });
});

describe('invite line with refund dates (P468 r2)', () => {
  it('no ticket types, one cancelled date with no orders, other dates on: the invite line shows', async () => {
    q.range = async () => ({ data: [], error: null });
    h.ws = { ...(h.ws as object), dates: [d('fut', '2026-12-19'), d('live', '2026-12-26', 'scheduled')] };
    summaries = { fut: plan([]) };
    at();
    expect((await screen.findByTestId('tix3-empty')).textContent).toBe('No tickets yet. Add your first one and people can buy it.');
    expect(screen.getAllByTestId('tix3-empty')).toHaveLength(1);
    expect(screen.queryByTestId('tix3-refunds')).toBeNull();
  });
});
