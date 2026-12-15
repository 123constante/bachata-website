// @vitest-environment jsdom
// P398: a half-made, saved or still-saving NEW ticket row survives the EVENT load-error card (the real
// WorkspaceGate, fed through the rpc mock) and the ticket load-error shell. After Retry the form mounts
// again and must still know the row, and must not start a second save while the first one is running.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect } from 'react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';

const h = vi.hoisted(() => ({
  fl: {} as Record<string, boolean>,
  rpc: vi.fn(), upsert: vi.fn(), status: vi.fn(), early: vi.fn(), manage: vi.fn(), stripe: vi.fn(), onboard: vi.fn(),
  log: [] as string[],
  wsFail: false,
  navs: [] as string[],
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
// The event's linked organiser page: the workspace row's legacy-named key is not spelled here (the runtime
// architecture guard forbids it outside the boundary files), so the boundary reader answers it instead.
vi.mock('@/modules/organiser/shared/selfServeApi', async (orig) => ({ ...(await orig<object>()), linkedOrganiserIds: () => ['org-1'] }));
vi.mock('../../../tickets/ticketsApi', async (orig) => ({
  ...(await orig<object>()),
  upsertTicketType: (...a: unknown[]) => h.upsert(...a), setTicketStatus: (...a: unknown[]) => h.status(...a),
  setEarlyBird: (...a: unknown[]) => h.early(...a), fetchManagedTypes: (...a: unknown[]) => h.manage(...a),
  fetchStripeAccount: (...a: unknown[]) => h.stripe(...a), startOnboarding: (...a: unknown[]) => h.onboard(...a),
}));

import { TicketEditor } from '../TicketEditor';
import { V2 } from '../../v2/copy';
import { P3_BASE } from '../../shell/paths';
import { ticketKeys } from '../../../tickets/ticketsApi';
import { eventWorkspaceQueryKey } from '../../../shared/runCommands';
import { item, program, wsRaw } from '../../screens/__tests__/wsFixtures';

const LIST = `${P3_BASE}/events/s1/tickets`;
const managedOk = { ok: true, types: [{ id: 't1', basePricePence: 3000, effectivePricePence: 3000, hasOrders: false, hasPriceSteps: false, steps: [] }] };
const boom = () => { throw new Error('network'); };
/** admin_event_workspace_p5 in the live shape (wsFixtures, read by the real parseEventWorkspace). */
const wsPayload = (id: string) => wsRaw(
  { id, name: id === 's1' ? 'Ritmo Fridays' : 'Second Night', format: 'one_off' },
  program([item('pty', 'party', null, '21:00', '02:00')]),
  [],
);

/** Test-only links that move the SAME mounted router (no remount of the tree). */
function Go() {
  const nav = useNavigate();
  const loc = useLocation();
  // P401: every move of the router, in order (a late move from an unmounted form shows up here)
  useEffect(() => { h.navs.push(loc.pathname); }, [loc.key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <button type="button" data-testid="go-t1" onClick={() => nav(`${LIST}/t1`)}>t1</button>
      <button type="button" data-testid="go-s2-new" onClick={() => nav(`${P3_BASE}/events/s2/tickets/new`)}>s2</button>
      <button type="button" data-testid="go-list" onClick={() => nav(LIST)}>list</button>
      <button type="button" data-testid="go-s1-new" onClick={() => nav(`${LIST}/new`)}>s1 new</button>
    </>
  );
}
let client: QueryClient;
function at(path: string) {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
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

/** The workspace read fails from now on; its refetch lands on the EVENT error card. */
async function eventCardShows() {
  h.wsFail = true;
  await act(async () => { await client.invalidateQueries({ queryKey: eventWorkspaceQueryKey('s1') }); });
  expect(await screen.findByTestId('p3-event-error')).toBeTruthy();
}
/** The card's own retry button, with the workspace read working again. */
async function retryEventCard() {
  h.wsFail = false;
  const card = screen.getByTestId('p3-event-error');
  fireEvent.click(card.querySelector('button') as HTMLButtonElement);
  await screen.findByTestId('t-save');
}
/** The ticket reads fail from now on; their refetch lands on the TICKET error shell. */
async function ticketShellShows() {
  h.manage.mockReset().mockImplementation(async () => boom());
  await act(async () => { await client.invalidateQueries({ queryKey: ticketKeys.all }); });
  expect(await screen.findByTestId('tix3-error')).toBeTruthy();
}
async function retryTicketShell() {
  h.manage.mockReset().mockResolvedValue(managedOk);
  fireEvent.click(screen.getByTestId('tix3-retry'));
  await screen.findByTestId('t-save');
}
const shells = {
  event: [eventCardShows, retryEventCard],
  ticket: [ticketShellShows, retryTicketShell],
} as const;

beforeEach(() => {
  window.localStorage.clear();
  h.log = [];
  h.wsFail = false;
  h.navs = [];
  h.fl = { organiserP3: true, ticketEditorV3: true, ticketEarlyBird: false };
  h.rpc.mockReset().mockImplementation(async (fn: string, args?: { p_series_id?: string }) => {
    if (fn === 'admin_event_workspace_p5') return h.wsFail ? { data: null, error: { message: 'network' } } : { data: wsPayload(args?.p_series_id ?? 's1'), error: null };
    if (fn === 'ticket_sales_summary_v2') return { data: { ok: true, money_visible: false, ticket_types: [{ id: 't1', event_series_id: 's1', name: 'General', status: 'on_sale', price_pence: 3000, capacity: 50, reserved_count: 0, tickets_sold: 0, orders_paid: 0, gross_pence: 0 }] }, error: null };
    return { data: null, error: null };
  });
  h.upsert.mockReset().mockImplementation(async (a: { id: string | null }) => { h.log.push('upsert'); return { ok: true, id: a.id ?? 'new1' }; });
  h.status.mockReset().mockImplementation(async (id: string, s: string) => { h.log.push(`${s}:${id}`); return { ok: true }; });
  h.early.mockReset().mockImplementation(async () => { h.log.push('early'); return { ok: true }; });
  h.manage.mockReset().mockResolvedValue(managedOk);
  h.stripe.mockReset().mockResolvedValue({ charges_enabled: true, details_submitted: true });
  h.onboard.mockReset().mockResolvedValue({ kind: 'failed', reason: null });
});
afterEach(cleanup);

async function openNew(name: string, price: string) {
  at(`${LIST}/new`);
  await screen.findByTestId('t-save');
  type('t-name', name);
  type('t-price', price);
}
/** Early bird on, the row is made and goes on sale, the early step is refused: the saved id is carried. */
async function savedIdCarried() {
  h.fl.ticketEarlyBird = true;
  h.early.mockImplementation(async () => { h.log.push('early-refused'); return { ok: false, reason: null }; });
  await openNew('Early one', '12');
  fireEvent.click(screen.getByTestId('t-early'));
  type('t-early-price', '8');
  type('t-early-count', '20');
  await save();
  await waitFor(() => expect(h.log).toEqual(['upsert', 'on_sale:new1', 'early-refused']));
}
/** The first upsert is held open by the test; release() ends it. */
function holdUpsert() {
  let release: (v: { ok: true; id: string }) => void = () => {};
  h.upsert.mockImplementationOnce(() => { h.log.push('upsert'); return new Promise((r) => { release = r; }); });
  return (v: { ok: true; id: string }) => act(async () => { release(v); });
}

describe('P398 ticket editor page: the new-ticket carry sits above the event gate (halfMadeGateRemount)', () => {
  it('a. half-made row, then the EVENT card: Retry, Save closes the row BEFORE making another', async () => {
    h.status.mockImplementation(async (id: string, s: string) => { h.log.push(`${s}-fail:${id}`); throw new Error('network'); });
    await openNew('Late bird', '12');
    await save();
    await waitFor(() => expect(h.log).toEqual(['upsert', 'on_sale-fail:new1', 'closed-fail:new1']));
    await eventCardShows();
    await retryEventCard();
    expect(input('t-name').value).toBe('Late bird');
    expect(input('t-price').value).toBe('12');
    h.status.mockImplementation(async (id: string, s: string) => { h.log.push(`${s}:${id}`); return { ok: true }; });
    await save();
    await waitFor(() => expect(upserts()).toBe(2));
    const closedAt = h.log.indexOf('closed:new1');
    expect(closedAt).toBeGreaterThan(-1);
    expect(closedAt).toBeLessThan(h.log.lastIndexOf('upsert'));
  });

  it('b. saved id, then the EVENT card: Retry, Save retries the early step only', async () => {
    await savedIdCarried();
    await eventCardShows();
    await retryEventCard();
    expect(input('t-name').value).toBe('Early one');
    expect(input('t-price').value).toBe('12');
    h.early.mockImplementation(async () => { h.log.push('early'); return { ok: true }; });
    await save();
    await screen.findByTestId('list');
    expect(upserts()).toBe(1);
    expect(h.early).toHaveBeenCalledTimes(2);
  });

  for (const [shell, [show, retry]] of Object.entries(shells)) {
    it(`c. running save, the ${shell} error shell, Retry: Save stays busy and makes no second row`, async () => {
      const release = holdUpsert();
      await openNew('Late bird', '12');
      await save();
      expect(upserts()).toBe(1);
      await show();
      await retry();
      const btn = screen.getByTestId('t-save') as HTMLButtonElement;
      expect(btn.disabled).toBe(true);
      expect(btn.getAttribute('aria-busy')).toBe('true');
      expect(input('t-name').value).toBe('Late bird');
      expect(input('t-price').value).toBe('12');
      await act(async () => { fireEvent.click(btn); });
      expect(upserts()).toBe(1);
      await release({ ok: true, id: 'new1' });
      await screen.findByTestId('list');
      expect(upserts()).toBe(1);
    });

    it(`d. running save that fails, the ${shell} error shell, Retry: not busy, not-saved text, next Save closes first`, async () => {
      h.status.mockImplementation(async (id: string, s: string) => { h.log.push(`${s}-fail:${id}`); throw new Error('network'); });
      const release = holdUpsert();
      await openNew('Late bird', '12');
      await save();
      await show();
      await retry();
      expect((screen.getByTestId('t-save') as HTMLButtonElement).disabled).toBe(true);
      await release({ ok: true, id: 'new1' });
      await waitFor(() => expect((screen.getByTestId('t-save') as HTMLButtonElement).disabled).toBe(false));
      expect(screen.getByTestId('t-save').getAttribute('aria-busy')).toBe('false');
      expect((await screen.findByTestId('t-err')).textContent).toBe(V2.ticketSheet.notSaved);
      expect(input('t-name').value).toBe('Late bird');
      expect(input('t-price').value).toBe('12');
      expect(upserts()).toBe(1);
      expect(h.log).toEqual(['upsert', 'on_sale-fail:new1', 'closed-fail:new1']);
      h.status.mockImplementation(async (id: string, s: string) => { h.log.push(`${s}:${id}`); return { ok: true }; });
      await save();
      await waitFor(() => expect(upserts()).toBe(2));
      const closedAt = h.log.indexOf('closed:new1');
      expect(closedAt).toBeGreaterThan(-1);
      expect(closedAt).toBeLessThan(h.log.lastIndexOf('upsert'));
    });
  }

  it('e. the series is part of the key: a saved id on s1 New ticket is not carried to s2 New ticket', async () => {
    await savedIdCarried();
    fireEvent.click(screen.getByTestId('go-s2-new'));
    await waitFor(() => expect(screen.getByText('Second Night')).toBeTruthy());
    await screen.findByTestId('t-save');
    type('t-name', 'Other night');
    type('t-price', '10');
    await save();
    await waitFor(() => expect(upserts()).toBe(2));
    expect(h.upsert.mock.calls[1][0]).toMatchObject({ id: null, seriesId: 's2', name: 'Other night' });
  });

  it('f. an existing ticket gets no carry: a saved id on New ticket, then t1, Save writes t1', async () => {
    await savedIdCarried();
    fireEvent.click(screen.getByTestId('go-t1'));
    expect((await screen.findByTestId('tix3-title')).textContent).toBe('Edit ticket');
    await waitFor(() => expect(screen.getByTestId('t-sold').textContent).toBe('0 sold across all dates'));
    type('t-name', 'General plus');
    await save();
    await waitFor(() => expect(h.upsert).toHaveBeenCalledTimes(2));
    expect(h.upsert.mock.calls[1][0]).toMatchObject({ id: 't1', name: 'General plus' });
  });
});

/** P401: leave the editor for the ticket list on the SAME router (the form unmounts), then open s1 New ticket again. */
async function leaveAndReopen() {
  fireEvent.click(screen.getByTestId('go-list'));
  await screen.findByTestId('list');
  fireEvent.click(screen.getByTestId('go-s1-new'));
  await screen.findByTestId('t-save');
}
/** The first upsert is held open; release(v) ends it with ANY answer (a refusal too). */
function holdUpsertAny() {
  let release: (v: unknown) => void = () => {};
  h.upsert.mockImplementationOnce(() => { h.log.push('upsert'); return new Promise((r) => { release = r; }); });
  return (v: unknown) => act(async () => { release(v); });
}
/** Lets late promise work (a forgotten navigation) land before counting. */
const settle = async () => { for (let i = 0; i < 5; i += 1) await act(async () => { await Promise.resolve(); }); };
const listVisits = () => h.navs.filter((x) => x === LIST).length;
const saveBtn = () => screen.getByTestId('t-save') as HTMLButtonElement;

describe('P401 ticket editor: the new-ticket carry outlives leaving the page (halfMadeGateRemount)', () => {
  it('g. leave mid-save and open New ticket again: Save busy, no second row, ONE move to the list', async () => {
    const release = holdUpsert();
    await openNew('Late bird', '12');
    await save();
    expect(upserts()).toBe(1);
    await leaveAndReopen();
    expect(saveBtn().disabled).toBe(true);
    expect(saveBtn().getAttribute('aria-busy')).toBe('true');
    expect(input('t-name').value).toBe('Late bird');
    await act(async () => { fireEvent.click(saveBtn()); });
    expect(upserts()).toBe(1);
    h.navs = [];
    await release({ ok: true, id: 'new1' });
    await screen.findByTestId('list');
    await settle();
    expect(upserts()).toBe(1);
    expect(listVisits()).toBe(1);
  });

  it('h. leave mid-save, the save FAILS: the reopened form shows not saved, keeps input, next Save closes first', async () => {
    h.status.mockImplementation(async (id: string, s: string) => { h.log.push(`${s}-fail:${id}`); throw new Error('network'); });
    const release = holdUpsert();
    await openNew('Late bird', '12');
    await save();
    await leaveAndReopen();
    expect(saveBtn().disabled).toBe(true);
    await release({ ok: true, id: 'new1' });
    await waitFor(() => expect(saveBtn().disabled).toBe(false));
    expect(saveBtn().getAttribute('aria-busy')).toBe('false');
    expect((await screen.findByTestId('t-err')).textContent).toBe(V2.ticketSheet.notSaved);
    expect(input('t-name').value).toBe('Late bird');
    expect(input('t-price').value).toBe('12');
    expect(h.log).toEqual(['upsert', 'on_sale-fail:new1', 'closed-fail:new1']);
    h.status.mockImplementation(async (id: string, s: string) => { h.log.push(`${s}:${id}`); return { ok: true }; });
    await save();
    await waitFor(() => expect(upserts()).toBe(2));
    const closedAt = h.log.indexOf('closed:new1');
    expect(closedAt).toBeGreaterThan(-1);
    expect(closedAt).toBeLessThan(h.log.lastIndexOf('upsert'));
  });

  for (const [shell, [show, retry]] of Object.entries(shells)) {
    it(`i. the carried save fails while the ${shell} error shell is up: after Retry the not-saved text shows at once`, async () => {
      h.status.mockImplementation(async (id: string, s: string) => { h.log.push(`${s}-fail:${id}`); throw new Error('network'); });
      const release = holdUpsert();
      await openNew('Late bird', '12');
      await save();
      await show();
      await release({ ok: true, id: 'new1' });
      expect(h.log).toEqual(['upsert', 'on_sale-fail:new1', 'closed-fail:new1']);
      await retry();
      expect(screen.getByTestId('t-err').textContent).toBe(V2.ticketSheet.notSaved);
      expect(input('t-name').value).toBe('Late bird');
      expect(input('t-price').value).toBe('12');
    });

    it(`j. the carried save ends on invalid_sales_window while the ${shell} error shell is up: after Retry the not-saved text shows`, async () => {
      const release = holdUpsertAny();
      await openNew('Late bird', '12');
      await save();
      await show();
      await release({ ok: false, reason: 'invalid_sales_window' });
      await retry();
      expect(screen.getByTestId('t-err').textContent).toBe(V2.ticketSheet.notSaved);
      expect(input('t-name').value).toBe('Late bird');
      expect(input('t-price').value).toBe('12');
      expect(upserts()).toBe(1);
    });
  }

  for (const [shell, [show]] of Object.entries(shells)) {
    it(`n. the save SUCCEEDS while the ${shell} error shell is up: Retry goes to the list, no second row`, async () => {
      const release = holdUpsert();
      await openNew('Late bird', '12');
      await save();
      await show();
      await release({ ok: true, id: 'new1' });
      await settle();
      h.navs = [];
      h.wsFail = false;
      h.manage.mockReset().mockResolvedValue(managedOk);
      const card = shell === 'event' ? screen.getByTestId('p3-event-error').querySelector('button') as HTMLButtonElement : screen.getByTestId('tix3-retry');
      fireEvent.click(card);
      await screen.findByTestId('list');
      await settle();
      expect(upserts()).toBe(1);
      expect(listVisits()).toBe(1);
    });
  }

  it('o. the 30 minutes count from the last save, not from opening the page: the half-made row is still known', async () => {
    const start = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(start);
    try {
      h.status.mockImplementation(async (id: string, s: string) => { h.log.push(`${s}-fail:${id}`); throw new Error('network'); });
      await openNew('Late bird', '12');
      clock.mockReturnValue(start + 40 * 60 * 1000);
      await save();
      await waitFor(() => expect(h.log).toEqual(['upsert', 'on_sale-fail:new1', 'closed-fail:new1']));
      clock.mockReturnValue(start + 45 * 60 * 1000);
      await leaveAndReopen();
      h.status.mockImplementation(async (id: string, s: string) => { h.log.push(`${s}:${id}`); return { ok: true }; });
      await save();
      await waitFor(() => expect(upserts()).toBe(2));
      const closedAt = h.log.indexOf('closed:new1');
      expect(closedAt).toBeGreaterThan(-1);
      expect(closedAt).toBeLessThan(h.log.lastIndexOf('upsert'));
    } finally { clock.mockRestore(); }
  });

  it('m. a saved id from an EARLIER visit is dropped: New ticket again, a new name, Save writes that name', async () => {
    await savedIdCarried();
    await leaveAndReopen();
    type('t-name', 'Second try');
    h.early.mockImplementation(async () => { h.log.push('early'); return { ok: true }; });
    await save();
    await waitFor(() => expect(upserts()).toBe(2));
    expect(h.upsert.mock.calls[1][0]).toMatchObject({ id: null, seriesId: 's1', name: 'Second try' });
  });

  it('k. an existing ticket never takes a carry: not busy beside a running New save, nor after its own save and a shell', async () => {
    const releaseNew = holdUpsert();
    await openNew('Late bird', '12');
    await save();
    fireEvent.click(screen.getByTestId('go-t1'));
    expect((await screen.findByTestId('tix3-title')).textContent).toBe('Edit ticket');
    await waitFor(() => expect(screen.getByTestId('t-sold').textContent).toBe('0 sold across all dates'));
    expect(saveBtn().disabled).toBe(false);
    await releaseNew({ ok: true, id: 'new1' });
    await settle();
    if (!screen.queryByTestId('t-save')) fireEvent.click(screen.getByTestId('go-t1'));
    await waitFor(() => expect(screen.getByTestId('t-sold').textContent).toBe('0 sold across all dates'));
    // t1's OWN save runs while the ticket shell replaces its form: the form after Retry starts free, as before P398
    const releaseT1 = holdUpsert();
    type('t-name', 'General plus');
    await save();
    await ticketShellShows();
    await retryTicketShell();
    expect(saveBtn().disabled).toBe(false);
    expect(saveBtn().getAttribute('aria-busy')).toBe('false');
    await releaseT1({ ok: true, id: 't1' });
    await settle();
  });

  it('l. a tap that lands on the waiting form before it paints busy makes no second upsert', async () => {
    const release = holdUpsert();
    await openNew('Late bird', '12');
    await save();
    await eventCardShows();
    await retryEventCard();
    // the button's own handler, as a quick second tap that the phone delivers before the disabled state is drawn
    const btn = saveBtn();
    const propsKey = Object.keys(btn).find((k) => k.startsWith('__reactProps$')) as string;
    const props = (btn as unknown as Record<string, { onClick: () => void }>)[propsKey];
    await act(async () => { props.onClick(); });
    expect(upserts()).toBe(1);
    await release({ ok: true, id: 'new1' });
    await screen.findByTestId('list');
    expect(upserts()).toBe(1);
  });
});
