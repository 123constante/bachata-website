// @vitest-environment jsdom
/**
 * P698 + P699 (docs/briefs/p698-p699-checkout-client.md): both buy screens against a small fake of
 * ticket-checkout that keeps orders by checkout_request_id and holds stock until released. Only the
 * network is faked, so the ids, the retries and the release are the real ones.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const h = vi.hoisted(() => ({ user: null as null | { email: string }, rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: h.user ? { access_token: 'user-jwt' } : null } }) }, rpc: h.rpc },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, authStatus: 'ready', signOut: vi.fn() }) }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: unknown }) => children }));
vi.mock('@/lib/seo', () => ({ useSeo: () => undefined }));

import { TicketsBlock } from '../TicketsBlock';
import { TicketPickerB1 } from '../TicketPickerB1';
import { ThanksFallback } from '../TicketThanksPage';
import { fetchPublicTicketTypes } from '../ticketCheckoutApi';

const LIVE = 'https://bachatacalendar.co.uk';
const NOW = new Date('2026-11-04T12:00:00Z');
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
type Body = Record<string, unknown> & { action?: string; checkout_request_id?: string; buyer_email?: string; order_id?: string };
type Reply = { status: number; json: unknown };
interface Order { id: string; held: number; free: boolean; paid: boolean; closed: boolean; body: string }

const server = { price: 1200, stock: 1, orders: new Map<string, Order>(), sent: [] as Body[], released: [] as Body[], next: [] as (Reply | 'lost' | 'offline')[], releaseReply: null as Reply | 'offline' | null };
const liveOrders = () => [...server.orders.values()].filter((o) => !o.closed);
const no = (reason: string, status = 409, extra = {}): Reply => ({ status, json: { ok: false, reason, ...extra } });

function checkout(b: Body): Reply {
  const id = b.checkout_request_id ?? `none-${server.sent.length}`;
  const { buyer_name: _n, success_url: _s, cancel_url: _c, checkout_request_id: _i, ...rest } = b;
  const body = JSON.stringify(rest);
  let o = server.orders.get(id);
  if (o && o.body !== body) return no('request_mismatch');
  if (o?.closed) return no('checkout_closed');
  if (o?.paid) return no('checkout_completed', 409, { order_id: o.id });
  if (!o) {
    if (liveOrders().reduce((s, x) => s + x.held, 0) >= server.stock) return no('sold_out');
    o = { id: `00000000-0000-4000-8000-00000000000${server.orders.size + 1}`, held: 1, free: server.price === 0, paid: false, closed: false, body };
    server.orders.set(id, o);
  }
  return { status: 200, json: o.free ? { ok: true, order_id: o.id, free: true } : { ok: true, order_id: o.id, checkout_url: `https://checkout.stripe.com/${o.id}`, hold_expires_at: 'x' } };
}
function release(b: Body): Reply {
  const o = server.orders.get(b.checkout_request_id ?? '');
  if (!o || o.id !== b.order_id) return no('not_found', 404);
  if (o.paid || o.free || o.closed) return no('not_releasable');
  o.closed = true;
  return { status: 200, json: { ok: true, released: true } };
}

const assign = vi.fn();
let pageLoad = 1;
const setOrigin = () => Object.defineProperty(performance, 'timeOrigin', { configurable: true, get: () => pageLoad });

beforeEach(() => {
  Object.assign(server, { price: 1200, stock: 1, orders: new Map(), sent: [], released: [], next: [], releaseReply: null });
  h.user = null;
  sessionStorage.clear();
  pageLoad += 1;
  setOrigin();
  vi.stubEnv('VITE_SUPABASE_URL', 'https://x.supabase.co');
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'anon');
  vi.stubGlobal('location', { ...window.location, assign, origin: LIVE });
  h.rpc.mockImplementation(async (fn: string) => {
    if (fn === 'ticket_order_public_status_v1') return { data: { status: 'paid' }, error: null };
    const left = server.stock - liveOrders().reduce((s, o) => s + o.held, 0);
    return { error: null, data: [{ id: 'a', name: 'Party', price_pence: server.price, currency: 'gbp', status: left > 0 ? 'on_sale' : 'sold_out', remaining: left, sales_open_at: null, sales_close_at: null, occurrence_id: null, series_wide: true, sold_out: left <= 0, needs_night: false }] };
  });
  vi.stubGlobal('fetch', vi.fn(async (_u: string, init: { body: string }) => {
    const b = JSON.parse(init.body) as Body;
    let r: Reply;
    if (b.action === 'release_own_hold') {
      server.released.push(b);
      if (server.releaseReply === 'offline') throw new TypeError('offline');
      r = server.releaseReply ?? release(b);
    } else {
      server.sent.push(b);
      const n = server.next.shift();
      if (n === 'offline') throw new TypeError('offline');
      r = n && n !== 'lost' ? n : checkout(b);
      if (n === 'lost') throw new TypeError('reply lost');
    }
    return { status: r.status, json: async () => r.json };
  }));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); assign.mockReset(); });

type Screen = 'classic' | 'picker';
const mount = (s: Screen, search = '', client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) => render(
  <QueryClientProvider client={client}>
    <MemoryRouter initialEntries={[`/event/e1${search}`]}>
      <Routes>
        <Route path="/event/:id" element={s === 'classic'
          ? <TicketsBlock seriesId="e1" occurrenceId={null} organiserId="o1" now={NOW} origin={LIVE} />
          : <TicketPickerB1 seriesId="e1" occurrenceId={null} title="Coco" dateLine={null} onClose={() => {}} now={NOW} />} />
        <Route path="/tickets/thanks" element={<ThanksFallback />} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);
/** Fill what the screen needs, ready for Buy. The picker buyer is signed in, the classic one a guest. */
async function ready(s: Screen, email = 'a@b.co') {
  if (s === 'classic') {
    await screen.findByLabelText(/Email/);
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: email } });
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Ana' } });
    fireEvent.click(screen.getByRole('checkbox'));
  } else fireEvent.click(await screen.findByRole('button', { name: 'Add one Party' }));
}
const buyButton = (s: Screen) => (s === 'classic' ? screen.getByRole('button', { name: /^(Buy tickets|Get free ticket)$/ }) : screen.getByTestId('picker-continue')) as HTMLButtonElement;
const buy = async (s: Screen, sends: number) => {
  await waitFor(() => expect(buyButton(s).disabled).toBe(false));
  fireEvent.click(buyButton(s));
  await waitFor(() => expect(server.sent.length).toBe(sends), { timeout: 4000 });
};
const restored = () => act(async () => { const e = new Event('pageshow'); Object.assign(e, { persisted: true }); window.dispatchEvent(e); });
const ids = () => server.sent.map((b) => b.checkout_request_id);
const toStripe = async (s: Screen) => { mount(s); await ready(s); await buy(s, 1); await waitFor(() => expect(assign).toHaveBeenCalledTimes(1)); };
const start = (s: Screen) => { if (s === 'picker') h.user = { email: 'a@b.co' }; };

describe.each<Screen>(['classic', 'picker'])('%s', (s) => {
  beforeEach(() => start(s));

  it('Back from Stripe, page restored from cache: the hold goes back, Sold out clears, a new id buys again', async () => {
    await toStripe(s);
    expect(server.released).toHaveLength(0); // still leaving: never released on the way out
    await restored();
    await waitFor(() => expect(server.released).toHaveLength(1));
    expect(server.released[0]).toEqual({ action: 'release_own_hold', order_id: '00000000-0000-4000-8000-000000000001', checkout_request_id: ids()[0] });
    if (s === 'classic') expect((screen.getByLabelText(/Email/) as HTMLInputElement).value).toBe('a@b.co');
    await buy(s, 2);
    await waitFor(() => expect(assign).toHaveBeenCalledTimes(2));
    expect(ids()[1]).toMatch(UUID);
    expect(ids()[1]).not.toBe(ids()[0]);
  });

  it.each([['Stripe cancel link', '?tickets=cancelled'], ['Back with a fresh load', '']])('%s: released once, a reload adds nothing', async (_l, search) => {
    await toStripe(s);
    for (let load = 0; load < 2; load += 1) {
      cleanup();
      pageLoad += 1;
      mount(s, search);
      await waitFor(() => expect(screen.queryByText('Party')).toBeTruthy());
      expect(screen.queryByText(/Sold out/i)).toBeNull();
    }
    expect(server.released).toHaveLength(1);
  });

  it.each<[string, Reply | 'offline']>([['no signal', 'offline'], ['rate_limited', no('rate_limited', 429)], ['stripe_error', no('stripe_error', 502)]])('release fails (%s): silent, and the retry sends the same id', async (_l, reply) => {
    server.stock = 5;
    server.releaseReply = reply;
    await toStripe(s);
    await restored();
    await waitFor(() => expect(server.released).toHaveLength(1));
    expect(screen.queryByRole('alert')).toBeNull();
    await buy(s, 2);
    expect(ids()[1]).toBe(ids()[0]);
    expect(server.orders.size).toBe(1);
  });

  it('the payment landed: not_releasable is asked once, and the next tap shows the order', async () => {
    server.stock = 5;
    await toStripe(s);
    [...server.orders.values()][0].paid = true;
    await restored();
    await restored();
    expect(server.released).toHaveLength(1);
    await buy(s, 2);
    if (s === 'classic') await screen.findByTestId('tickets-thanks');
    else await waitFor(() => expect(assign).toHaveBeenLastCalledWith('/tickets/thanks?o=00000000-0000-4000-8000-000000000001'));
    expect(server.orders.size).toBe(1);
  });

  it('free booking with a lost reply: the next tap gets the same order, and it is never released', async () => {
    Object.assign(server, { price: 0, stock: 5, next: ['lost'] });
    mount(s);
    await ready(s);
    await buy(s, 1);
    await buy(s, 2);
    expect(ids()[0]).toMatch(UUID);
    expect(ids()[1]).toBe(ids()[0]);
    expect(server.orders.size).toBe(1);
    pageLoad += 1;
    await restored();
    expect(server.released).toHaveLength(0);
  });

  it('lost reply, then a reload: the same basket still sends the same id', async () => {
    Object.assign(server, { stock: 5, next: ['lost'] });
    mount(s);
    await ready(s);
    await buy(s, 1);
    cleanup();
    if (s === 'picker') sessionStorage.removeItem('bc.pickerBasket.e1.');
    pageLoad += 1;
    mount(s);
    await ready(s);
    await buy(s, 2);
    expect(ids()[1]).toBe(ids()[0]);
  });

  it('two quick taps send one request', async () => {
    mount(s);
    await ready(s);
    await waitFor(() => expect(buyButton(s).disabled).toBe(false));
    const b = buyButton(s);
    act(() => { b.click(); b.click(); });
    await waitFor(() => expect(assign).toHaveBeenCalledTimes(1));
    expect(server.sent).toHaveLength(1);
  });

  it.each(['request_mismatch', 'checkout_closed'])('%s: sent once more with a new id', async (reason) => {
    server.next = [no(reason)];
    mount(s);
    await ready(s);
    await buy(s, 2);
    await waitFor(() => expect(assign).toHaveBeenCalledTimes(1));
    expect(ids()[1]).not.toBe(ids()[0]);
  });

  it('checkout_in_progress: asks again shortly with the same id', async () => {
    server.next = [no('checkout_in_progress')];
    mount(s);
    await ready(s);
    await buy(s, 2);
    await waitFor(() => expect(assign).toHaveBeenCalledTimes(1));
    expect(ids()[1]).toBe(ids()[0]);
  });

  it('storage blocked: buying works, and a retry on this page keeps its id', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('blocked'); });
    server.next = ['offline'];
    mount(s);
    await ready(s);
    await buy(s, 1);
    await buy(s, 2);
    await waitFor(() => expect(assign).toHaveBeenCalledTimes(1));
    expect(ids()[1]).toBe(ids()[0]);
    await restored();
    await waitFor(() => expect(server.released).toHaveLength(1));
  });
});

describe('what counts as the same order', () => {
  it('a new email is a new id; a new name or letter case is not', async () => {
    Object.assign(server, { stock: 5, next: ['offline', 'offline', 'offline'] });
    mount('classic');
    await ready('classic');
    await buy('classic', 1);
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: 'Bea' } });
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'A@b.co' } });
    await buy('classic', 2);
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'c@d.co' } });
    await buy('classic', 3);
    expect(ids()[1]).toBe(ids()[0]);
    expect(ids()[2]).not.toBe(ids()[0]);
  });
  it('signed in on the classic page: the same flow', async () => {
    h.user = { email: 'a@b.co' };
    await toStripe('classic');
    await restored();
    await waitFor(() => expect(server.released).toHaveLength(1));
  });
});

const reload = () => { cleanup(); pageLoad += 1; };

it('a release that never answers does not delay the list; checkout still waits for it', async () => {
  server.stock = 5;
  await toStripe('classic');
  reload();
  let answer = () => {};
  const inner = globalThis.fetch;
  vi.stubGlobal('fetch', vi.fn(async (u: string, init: { body: string }) => {
    if (init.body.includes('release_own_hold')) await new Promise<void>((r) => { answer = r; });
    return inner(u, init);
  }));
  expect((await fetchPublicTicketTypes('e1', null))[0].status).toBe('on_sale');
  mount('classic');
  await ready('classic');
  await waitFor(() => expect(buyButton('classic').disabled).toBe(false));
  fireEvent.click(buyButton('classic'));
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  expect(server.sent).toHaveLength(1);
  await act(async () => { answer(); });
  await waitFor(() => expect(server.sent).toHaveLength(2));
  expect(server.released).toHaveLength(1);
});

it('a release that times out with Buy already tapped starts no second release beside the checkout', async () => {
  server.stock = 5;
  await toStripe('classic');
  reload();
  let calls = 0;
  let timeOut = () => {};
  const inner = globalThis.fetch;
  vi.stubGlobal('fetch', vi.fn(async (u: string, init: { body: string }) => {
    if (!init.body.includes('release_own_hold')) return inner(u, init);
    calls += 1;
    await new Promise<void>((r) => { timeOut = r; });
    throw new DOMException('timed out', 'TimeoutError');
  }));
  // What app/root.tsx does on the event: re-read the ticket list.
  // A tick later, like root's cancel-then-re-read: by then the timed-out release is no longer in flight.
  const reread = () => void setTimeout(() => void fetchPublicTicketTypes('e1', null), 0);
  window.addEventListener('bc:hold-released', reread);
  mount('classic');
  await ready('classic');
  await waitFor(() => expect(buyButton('classic').disabled).toBe(false));
  fireEvent.click(buyButton('classic'));
  const reads = h.rpc.mock.calls.length;
  await act(async () => { timeOut(); await new Promise((r) => setTimeout(r, 50)); });
  window.removeEventListener('bc:hold-released', reread);
  expect(h.rpc.mock.calls.length).toBeGreaterThan(reads);
  expect(server.sent).toHaveLength(2);
  expect(calls).toBe(1);
});

it('a release that keeps failing stops after three page loads; a new trip to Stripe asks again', async () => {
  server.stock = 5;
  server.releaseReply = no('stripe_error', 502);
  await toStripe('classic');
  for (let load = 0; load < 6; load += 1) {
    reload();
    await fetchPublicTicketTypes('e1', null);
    await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  }
  expect(server.released).toHaveLength(3);
  mount('classic');
  await ready('classic');
  await buy('classic', 2);
  await waitFor(() => expect(assign).toHaveBeenCalledTimes(2));
  expect(ids()[1]).toBe(ids()[0]);
  reload();
  await fetchPublicTicketTypes('e1', null);
  await waitFor(() => expect(server.released).toHaveLength(4));
});

it('repeat failures in one page load count once, so a later load can still release', async () => {
  server.releaseReply = 'offline';
  await toStripe('classic');
  reload();
  for (let call = 0; call < 5; call += 1) {
    await fetchPublicTicketTypes('e1', null);
    await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  }
  server.releaseReply = null;
  reload();
  await fetchPublicTicketTypes('e1', null);
  await waitFor(() => expect(server.orders.size && liveOrders()).toHaveLength(0));
});

it('a release on a restored page re-reads every ticket list, not only the screen\u2019s', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const read = vi.fn(async () => 'x');
  const off = new QueryObserver(client, { queryKey: ['public-ticket-types', 'other', null], queryFn: read }).subscribe(() => {});
  server.stock = 5;
  await toStripe('classic');
  cleanup();
  mount('classic', '', client);
  await ready('classic');
  await restored();
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  off();
});

it('a released hold is announced, the next read has the stock, and the thanks page never releases', async () => {
  await toStripe('classic');
  reload();
  const told = vi.fn();
  window.addEventListener('bc:hold-released', told);
  await fetchPublicTicketTypes('e1', null);
  await waitFor(() => expect(told).toHaveBeenCalledTimes(1));
  window.removeEventListener('bc:hold-released', told);
  expect((await fetchPublicTicketTypes('e1', null))[0].status).toBe('on_sale');
  expect(server.released).toHaveLength(1);

  mount('classic');
  await ready('classic');
  await buy('classic', 2);
  await waitFor(() => expect(assign).toHaveBeenCalledTimes(2));
  cleanup();
  pageLoad += 1;
  render(<MemoryRouter initialEntries={['/tickets/thanks']}><ThanksFallback /></MemoryRouter>);
  await screen.findByText(/^Confirmed/);
  await fetchPublicTicketTypes('e1', null); // a later visit to the event
  expect(server.released).toHaveLength(1);
});
