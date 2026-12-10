// @vitest-environment jsdom
// P394: a half-made (or already saved) NEW ticket row survives the editor's load-error screen.
// The error shell replaces the form when a refetch fails; after Retry the form mounts again and must still
// know the row, so Save never makes a second one.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({
  fl: {} as Record<string, boolean>,
  rpc: vi.fn(), upsert: vi.fn(), status: vi.fn(), early: vi.fn(), manage: vi.fn(), stripe: vi.fn(), onboard: vi.fn(),
  log: [] as string[],
}));
vi.mock('@/lib/featureFlags', async (orig) => {
  const actual = await orig<{ flags: Record<string, unknown> }>();
  return { ...actual, flags: new Proxy(actual.flags, { get: (t, k: string) => (k in h.fl ? h.fl[k] : t[k]) }) };
});
const q: Record<string, unknown> = {};
Object.assign(q, {
  select: () => q, eq: () => q, order: () => q, range: async () => ({
    data: [{ id: 't1', event_series_id: 's1', occurrence_id: null, name: 'General', price_pence: 3000, capacity: 50, reserved: 0, sales_open_at: null, sales_close_at: null, status: 'on_sale', manual_sold_out: false }],
    error: null,
  }),
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => h.rpc(...a), from: () => q, auth: {} } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'me', email: 'me@x.example' }, signOut: vi.fn() }) }));
const ws = { series: { id: 's1', name: 'Ritmo Fridays', lifecycle_status: 'live', format: 'recurring', version: 1, default_ticket_url: null }, dates: [], organiserIds: ['org-1'] };
vi.mock('../../screens/EventPage', async (orig) => ({
  ...(await orig<object>()),
  WorkspaceGate: ({ children }: { children: (w: unknown, p: string | null) => ReactNode }) => <>{children(ws, null)}</>,
}));
vi.mock('../../../tickets/ticketsApi', async (orig) => ({
  ...(await orig<object>()),
  upsertTicketType: (...a: unknown[]) => h.upsert(...a), setTicketStatus: (...a: unknown[]) => h.status(...a),
  setEarlyBird: (...a: unknown[]) => h.early(...a), fetchManagedTypes: (...a: unknown[]) => h.manage(...a),
  fetchStripeAccount: (...a: unknown[]) => h.stripe(...a), startOnboarding: (...a: unknown[]) => h.onboard(...a),
}));

import { TicketEditor } from '../TicketEditor';
import { V2 } from '../../v2/copy';
import { P3_BASE } from '../../shell/paths';

const LIST = `${P3_BASE}/events/s1/tickets`;
const managedOk = { ok: true, types: [{ id: 't1', basePricePence: 3000, effectivePricePence: 3000, hasOrders: false, hasPriceSteps: false, steps: [] }] };
const boom = () => { throw new Error('network'); };

/** A test-only link that moves the SAME mounted router (no remount of the tree). */
function Go() {
  const nav = useNavigate();
  return (
    <>
      <button type="button" data-testid="go-t1" onClick={() => nav(`${LIST}/t1`)}>t1</button>
      <button type="button" data-testid="go-new" onClick={() => nav(`${LIST}/new`)}>new</button>
    </>
  );
}
function at(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Go />
        <Routes>
          <Route path={`${P3_BASE}/events/:seriesId/tickets`} element={<div data-testid="list" />} />
          {/* two routes, one component type in one place: the same shape as P3Routes */}
          <Route path={`${P3_BASE}/events/:seriesId/tickets/new`} element={<TicketEditor />} />
          <Route path={`${P3_BASE}/events/:seriesId/tickets/:ticketId`} element={<TicketEditor />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const input = (id: string) => screen.getByTestId(id) as HTMLInputElement;
const type = (id: string, v: string) => fireEvent.change(input(id), { target: { value: v } });
const save = async () => { await act(async () => { fireEvent.click(screen.getByTestId('t-save')); }); };
const upserts = () => h.log.filter((x) => x === 'upsert').length;
/** Reads fail from now on; the refetch that fail() starts lands on the error shell. */
const readsFail = () => { h.manage.mockReset().mockImplementation(async () => boom()); };
const readsWork = () => { h.manage.mockReset().mockResolvedValue(managedOk); };
const retry = async () => {
  readsWork();
  fireEvent.click(await screen.findByTestId('tix3-retry'));
  await screen.findByTestId('t-save');
};

beforeEach(() => {
  window.localStorage.clear();
  h.log = [];
  h.fl = { organiserP3: true, ticketEditorV3: true, ticketEarlyBird: false };
  h.rpc.mockReset().mockImplementation(async (fn: string) => {
    if (fn === 'ticket_sales_summary_v2') return { data: { ok: true, money_visible: false, ticket_types: [{ id: 't1', event_series_id: 's1', name: 'General', status: 'on_sale', price_pence: 3000, capacity: 50, reserved_count: 0, tickets_sold: 0, orders_paid: 0, gross_pence: 0 }] }, error: null };
    return { data: null, error: null };
  });
  h.upsert.mockReset().mockImplementation(async (a: { id: string | null }) => { h.log.push('upsert'); return { ok: true, id: a.id ?? 'new1' }; });
  h.status.mockReset().mockImplementation(async (id: string, s: string) => { h.log.push(`${s}:${id}`); return { ok: true }; });
  h.early.mockReset().mockImplementation(async () => { h.log.push('early'); return { ok: true }; });
  readsWork();
  h.stripe.mockReset().mockResolvedValue({ charges_enabled: true, details_submitted: true });
  h.onboard.mockReset().mockResolvedValue({ kind: 'failed', reason: null });
});
afterEach(cleanup);

/** New ticket typed, Save: the row is made, going on sale throws, the close throws, the refetch fails. */
async function halfMadeThenErrorShell() {
  h.status.mockImplementation(async (id: string, s: string) => { h.log.push(`${s}-fail:${id}`); throw new Error('network'); });
  at(`${LIST}/new`);
  await screen.findByTestId('t-save');
  type('t-name', 'Late bird');
  type('t-price', '12');
  readsFail();
  await save();
  expect(await screen.findByTestId('tix3-error')).toBeTruthy();
  expect(h.log).toEqual(['upsert', 'on_sale-fail:new1', 'closed-fail:new1']);
  await retry();
  // typed input is never lost
  expect(input('t-name').value).toBe('Late bird');
  expect(input('t-price').value).toBe('12');
}

describe('P394 ticket editor page: a half-made new row survives the load-error screen (halfMadeRemount)', () => {
  it('a. Retry then Save closes the half-made row BEFORE making another', async () => {
    await halfMadeThenErrorShell();
    h.status.mockImplementation(async (id: string, s: string) => { h.log.push(`${s}:${id}`); return { ok: true }; });
    await save();
    await waitFor(() => expect(upserts()).toBe(2));
    const closedAt = h.log.indexOf('closed:new1');
    const secondUpsert = h.log.lastIndexOf('upsert');
    expect(closedAt).toBeGreaterThan(-1);
    expect(closedAt).toBeLessThan(secondUpsert);
  });

  it('b. the close still fails: nothing new is made and the not-saved message shows', async () => {
    await halfMadeThenErrorShell();
    await save();
    expect((await screen.findByTestId('t-err')).textContent).toBe(V2.ticketSheet.notSaved);
    expect(upserts()).toBe(1);
    expect(h.log.filter((x) => x === 'closed-fail:new1').length).toBe(2);
    expect(input('t-name').value).toBe('Late bird');
    expect(input('t-price').value).toBe('12');
  });

  it('c. saved id: the early step refused, Retry, Save retries the early step only', async () => {
    h.fl.ticketEarlyBird = true;
    h.early.mockImplementation(async () => { h.log.push('early-refused'); return { ok: false, reason: null }; });
    at(`${LIST}/new`);
    await screen.findByTestId('t-save');
    type('t-name', 'Early one');
    type('t-price', '12');
    fireEvent.click(screen.getByTestId('t-early'));
    type('t-early-price', '8');
    type('t-early-count', '20');
    readsFail();
    await save();
    expect(await screen.findByTestId('tix3-error')).toBeTruthy();
    expect(h.log).toEqual(['upsert', 'on_sale:new1', 'early-refused']);
    await retry();
    expect(input('t-name').value).toBe('Early one');
    expect(input('t-early-price').value).toBe('8');
    h.early.mockImplementation(async () => { h.log.push('early'); return { ok: true }; });
    await save();
    await screen.findByTestId('list');
    expect(upserts()).toBe(1);
    expect(h.early).toHaveBeenCalledTimes(2);
  });

  it('d. moving to another ticket and back starts with nothing carried', async () => {
    h.fl.ticketEarlyBird = true;
    h.early.mockImplementation(async () => { h.log.push('early-refused'); return { ok: false, reason: null }; });
    at(`${LIST}/new`);
    await screen.findByTestId('t-save');
    type('t-name', 'Early one');
    type('t-price', '12');
    fireEvent.click(screen.getByTestId('t-early'));
    type('t-early-price', '8');
    type('t-early-count', '20');
    await save();
    await waitFor(() => expect(h.log).toEqual(['upsert', 'on_sale:new1', 'early-refused']));
    // the saved id is now carried for THIS new ticket; the same router moves away and back
    fireEvent.click(screen.getByTestId('go-t1'));
    expect((await screen.findByTestId('tix3-title')).textContent).toBe('Edit ticket');
    fireEvent.click(screen.getByTestId('go-new'));
    await waitFor(() => expect(screen.getByTestId('tix3-title').textContent).toBe('New ticket'));
    h.early.mockImplementation(async () => { h.log.push('early'); return { ok: true }; });
    type('t-name', 'Another one');
    await save();
    await waitFor(() => expect(upserts()).toBe(2));
  });

  it('e. an existing ticket gets no carry: after a failed edit and Retry, Save still writes that ticket', async () => {
    h.upsert.mockImplementation(async () => { h.log.push('upsert'); return { ok: false, reason: null }; });
    at(`${LIST}/t1`);
    await screen.findByTestId('t-save');
    await waitFor(() => expect(screen.getByTestId('t-sold').textContent).toBe('0 sold across all dates'));
    type('t-name', 'General plus');
    readsFail();
    await save();
    expect(await screen.findByTestId('tix3-error')).toBeTruthy();
    await retry();
    expect(input('t-name').value).toBe('General plus');
    await waitFor(() => expect(screen.getByTestId('t-sold').textContent).toBe('0 sold across all dates'));
    h.upsert.mockImplementation(async (a: { id: string | null }) => { h.log.push('upsert'); return { ok: true, id: a.id }; });
    await save();
    await waitFor(() => expect(h.upsert).toHaveBeenCalledTimes(2));
    expect(h.upsert.mock.calls[1][0]).toMatchObject({ id: 't1', name: 'General plus' });
  });
});
