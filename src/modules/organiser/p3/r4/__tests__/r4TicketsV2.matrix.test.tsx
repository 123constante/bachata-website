// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { rowOf, type HomeSeriesRow } from '../../data/home';
import { NOT_MANAGER, type TicketType, type TypeSales } from '../../../tickets/ticketModel';

const st = vi.hoisted(() => ({
  flagOn: false, ticketing: true, stripe: 'connected' as 'connected' | 'none' | 'half' | 'waiting' | 'loading',
  choice: null as unknown, types: { isSuccess: true, isError: false, data: [] as unknown[], refetch: vi.fn() },
  summary: { isError: false, data: null as unknown, refetch: vi.fn() }, door: null as unknown, setStatus: vi.fn(),
}));
vi.mock('@/lib/featureFlags', () => ({
  flags: new Proxy({}, { get: (_t, k) => (k === 'organiserLookTickets' ? st.flagOn : k === 'organiserTicketing' ? st.ticketing : k === 'stripeNudgeV2' ? true : false) }),
}));
vi.mock('../EventChoice', () => ({ useEventChoice: () => st.choice }));
vi.mock('../../tickets/data', () => ({
  useSeriesTypes: () => st.types,
  useSummary: () => st.summary,
  useStripe: () => ({
    query: {
      isSuccess: st.stripe !== 'loading',
      data: st.stripe === 'none' ? null : st.stripe === 'half' ? { charges_enabled: false, details_submitted: false, stripe_account_id: 'acct' } : st.stripe === 'waiting' ? { charges_enabled: false, details_submitted: true } : { charges_enabled: true },
    },
  }),
}));
vi.mock('../../dash/pastNights', () => ({ fetchDoorNight: async () => st.door }));
vi.mock('../../../tickets/ticketsApi', async (orig) => {
  const m = await orig<typeof import('../../../tickets/ticketsApi')>();
  return { ...m, setTicketStatus: (...a: unknown[]) => st.setStatus(...a) };
});
vi.mock('../../tickets/TicketsEntry', () => ({ TicketsEntry: (p: { startOn?: string }) => <div data-testid="entry-stub">{p.startOn ?? 'tickets'}</div> }));
vi.mock('../../../events/eventsApi', () => ({ useEventWorkspace: () => ({ data: null }) }));
vi.mock('../../../shared/runCommands', () => ({ useSendOnce: () => vi.fn() }));
vi.mock('../../screens/Toast', () => ({ useToast: () => ({ show: vi.fn(), run: vi.fn(), node: null }) }));
vi.mock('../../screens/StatusSheet', () => ({ StatusSheet: () => null }));
import { R4Tickets } from '../R4Tickets';

const TODAY = '2026-11-18';
const rowFor = (lifecycle: string, format: string, dates: readonly string[], nextStatus = 'scheduled') => rowOf({
  id: 's1', name: 'Friday Social', lifecycle_status: lifecycle, format, category: null,
  default_venue_name: 'Soho Dance Studio', default_cover_image_url: null, default_local_start_time: '21:00:00', upcoming_count: dates.length,
  next_dates: dates.map((d) => ({ occurrence_date: d, lifecycle_status: nextStatus, status: nextStatus, starts_at: `${d}T21:00:00Z`, start_time: '21:00', venue_name: null })),
} as unknown as HomeSeriesRow, TODAY);
const type = (id: string, status: TicketType['status'], capacity = 20): TicketType => ({
  id, seriesId: 's1', occurrenceId: null, name: id, pricePence: 1200, capacity, reserved: 0, reservedKnown: true,
  salesOpenAt: null, salesCloseAt: null, status, manualSoldOut: false,
});
const sale = (sold: number, paid: number, gross: number): TypeSales => ({
  id: 'Early', seriesId: 's1', ticketsSold: sold, ordersPaid: paid, ordersPending: 0, ordersRefunded: 0, ordersDisputed: 0,
  grossPence: gross, discountsPence: 0, bookingFeesPence: 0, refundedPence: 0,
} as unknown as TypeSales);

interface Setup { row?: ReturnType<typeof rowFor>; rows?: number; role?: string; types?: TicketType[] | null; error?: boolean; sold?: number; money?: boolean; loading?: boolean; cerror?: boolean; noPage?: boolean; noEvent?: boolean }
function setup(o: Setup = {}) {
  const row = o.row ?? rowFor('live', 'one_off', ['2026-11-20']);
  const rows = Array.from({ length: o.rows ?? 1 }, (_, n) => ({ ...row, id: n === 0 ? row.id : `s${n + 1}` }));
  st.choice = {
    loading: !!o.loading, error: !!o.cerror, noPage: !!o.noPage, retry: vi.fn(), choose: vi.fn(), today: TODAY, rows,
    page: o.noPage ? null : { id: 'o1', role: o.role ?? 'owner' }, eventId: row.id, event: o.noEvent ? null : row,
  };
  const types = o.types === undefined ? [type('Early', 'on_sale'), type('Late', 'paused')] : o.types;
  st.types = { isSuccess: types !== null && !o.error, isError: !!o.error, data: types ?? [], refetch: vi.fn() } as typeof st.types;
  st.summary = { isError: false, data: { ok: true, moneyVisible: o.money ?? true, types: [sale(o.sold ?? 3, 2, 3600)] }, refetch: vi.fn() };
  st.door = { result: 'ok', totalCount: o.sold ?? 3, inCount: 0 };
}
function Where() { const l = useLocation(); return <div data-testid="where">{l.pathname}{l.search}</div>; }
const view = () => render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={['/t']}><Routes><Route path="/t" element={<R4Tickets />} /><Route path="*" element={<Where />} /></Routes></MemoryRouter></QueryClientProvider>,
);
beforeEach(() => { st.flagOn = false; st.ticketing = true; st.stripe = 'connected'; st.setStatus.mockReset(); st.setStatus.mockResolvedValue({ ok: true }); });
afterEach(() => cleanup());

const BOTH = [false, true] as const;

describe.each(BOTH)('R4Tickets ready face (flag %s)', (on) => {
  beforeEach(() => { st.flagOn = on; });
  it('owner: big number, batches, who, money rows and the same sheets', async () => {
    setup({ sold: 3 });
    view();
    const big = await screen.findByTestId('r4-tix-big');
    expect(big.textContent).toContain('3');
    expect(big.textContent).toContain('of 40 sold');
    expect(screen.getByTestId('r4-tix-batches').getAttribute('href')).toContain('/events/s1/prices');
    if (on) {
      expect(screen.getByTestId('r4-tix-who').textContent).toBe('Who bought');
      expect(big.textContent).toContain('2Orders');
      expect(big.textContent).toContain('So far');
    } else {
      expect(screen.getByTestId('r4-tix-bar')).toBeTruthy();
      expect(screen.getByTestId('r4-tix-who').textContent).toContain('2 orders');
      expect(screen.getByTestId('r4-tix-money').textContent).toContain('so far');
    }
    expect(screen.queryByText('You see counts. The owner sees the money.')).toBeNull();
    fireEvent.click(screen.getByTestId('r4-tix-money'));
    expect(screen.getByTestId('r4-tix-sheet-money').textContent).toContain('Taken');
    expect(screen.getByTestId('r4-tix-sheet-money').textContent).toContain('Payout date and amount: coming soon.');
  });
  it('who bought opens the orders view', async () => {
    setup();
    view();
    fireEvent.click(await screen.findByTestId('r4-tix-who'));
    expect(screen.getByTestId('entry-stub').textContent).toBe('orders');
  });
  it('manager: no money row, the owner hint, Open now disabled? no, manager may open', async () => {
    setup({ role: 'manager', money: false });
    view();
    await screen.findByTestId('r4-tix');
    expect(screen.queryByTestId('r4-tix-money')).toBeNull();
    expect(screen.getByText('You see counts. The owner sees the money.')).toBeTruthy();
    expect((screen.getByTestId('r4-tix-open-now') as HTMLButtonElement).disabled).toBe(false);
  });
  it('contributor: Open now is disabled and the reason shows', async () => {
    setup({ role: 'contributor', money: false });
    view();
    await screen.findByTestId('r4-tix');
    expect((screen.getByTestId('r4-tix-open-now') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('r4-tix-batch-line').textContent).toContain('Only the owner or a manager can open tickets.');
  });
  it('Open now sends the same command; a failed one says so', async () => {
    setup();
    view();
    fireEvent.click(await screen.findByTestId('r4-tix-open-now'));
    await waitFor(() => expect(st.setStatus).toHaveBeenCalledWith('Late', 'on_sale'));
    cleanup();
    st.setStatus.mockResolvedValue({ ok: false });
    setup();
    view();
    fireEvent.click(await screen.findByTestId('r4-tix-open-now'));
    expect((await screen.findByRole('alert')).textContent).toContain('We couldn’t open it.');
  });
  it('no paused batch: no Open now, the count line', async () => {
    setup({ types: [type('Early', 'on_sale')] });
    view();
    await screen.findByTestId('r4-tix');
    expect(screen.queryByTestId('r4-tix-open-now')).toBeNull();
    expect(screen.getByTestId('r4-tix-batch-line').textContent).toBe(on ? '1 ticket to choose from.Price and batches\u203a' : '1 ticket to choose from.');
  });
  it('zero sold shows 0, not a missing number', async () => {
    setup({ sold: 0 });
    view();
    expect((await screen.findByTestId('r4-tix-big')).textContent).toContain('0');
  });
  it('past or cancelled night still renders the tab', async () => {
    setup({ row: rowFor('live', 'one_off', ['2026-11-20'], 'cancelled') });
    view();
    expect(await screen.findByTestId('r4-tix')).toBeTruthy();
    expect(screen.getByTestId('r4-tix-batches')).toBeTruthy();
  });
  it('several events: the arrows choose; one event: no arrows on the ready face', async () => {
    setup({ rows: 3 });
    view();
    await screen.findByTestId('r4-tix');
    if (on) fireEvent.click(screen.getByRole('button', { name: 'Next event' }));
    else fireEvent.change(screen.getByLabelText(/Change night/), { target: { value: 's2' } });
    expect((st.choice as { choose: ReturnType<typeof vi.fn> }).choose).toHaveBeenCalledWith('s2');
    cleanup();
    setup({ rows: 1 });
    view();
    await screen.findByTestId('r4-tix');
    expect(screen.queryByRole('button', { name: 'Next event' })).toBeNull();
    expect(screen.queryByTestId('r4-tix-pick')).toBeNull();
  });
  it('data fails: Failed keeps the select and retry refetches both reads', async () => {
    setup({ error: true });
    view();
    const alert = await screen.findByTestId('r4-tix-error');
    expect(alert.textContent).toContain('We could not load tickets');
    fireEvent.click(screen.getByTestId('r4-tix-retry'));
    expect(st.types.refetch).toHaveBeenCalled();
    expect(st.summary.refetch).toHaveBeenCalled();
  });
  it('types still loading', async () => {
    setup({ types: null });
    st.types = { isSuccess: false, isError: false, data: [], refetch: vi.fn() };
    view();
    expect(await screen.findByTestId('r4-tix-loading')).toBeTruthy();
  });
});

describe.each(BOTH)('R4Tickets empty face (flag %s)', (on) => {
  beforeEach(() => { st.flagOn = on; });
  it('owner, live: headline, Add a ticket opens the tickets sheet', () => {
    setup({ types: [] });
    view();
    expect(screen.getByTestId('r4-tix-empty').querySelector('h1')!.textContent).toBe(on ? 'Friday 20 November' : 'No tickets yet');
    expect(screen.getByText('Add your first ticket and it goes on sale on the event page.')).toBeTruthy();
    const add = screen.getByTestId('r4-tix-add') as HTMLButtonElement;
    expect(add.disabled).toBe(false);
    expect(add.textContent).toBe(on ? 'Add a ticket' : '+ Add a ticket');
    fireEvent.click(add);
    expect(screen.getByTestId('r4-tix-sheet-all')).toBeTruthy();
  });
  it('contributor: Add disabled with the reason', () => {
    setup({ types: [], role: 'contributor' });
    view();
    expect((screen.getByTestId('r4-tix-add') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('r4-tix-add-why').textContent).toBe(NOT_MANAGER);
  });
  it('draft event, owner: the draft card with Put live, Add disabled', () => {
    setup({ types: [], row: rowFor('draft', 'one_off', ['2026-11-20']) });
    view();
    expect((screen.getByTestId('r4-tix-add') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('r4-tix-draft-card').textContent).toContain('This event is a draft.');
    expect(screen.getByTestId('r4-tix-put-live')).toBeTruthy();
  });
  it('draft event, contributor: the reason line, no draft card', () => {
    setup({ types: [], role: 'contributor', row: rowFor('draft', 'one_off', ['2026-11-20']) });
    view();
    expect(screen.queryByTestId('r4-tix-draft-card')).toBeNull();
    expect(screen.getByTestId('r4-tix-add-why')).toBeTruthy();
  });
  it('several events: the arrows show', () => {
    setup({ types: [], rows: 2 });
    view();
    if (on) expect(screen.getByRole('button', { name: 'Next event' })).toBeTruthy();
    else expect(screen.getByTestId('r4-tix-pick')).toBeTruthy();
  });
});

describe.each(BOTH)('R4Tickets shell faces (flag %s)', (on) => {
  beforeEach(() => { st.flagOn = on; });
  it('loading, error, no page, no event, ticketing off', () => {
    setup({ loading: true }); view();
    expect(screen.getByTestId('r4-tix-loading')).toBeTruthy();
    cleanup(); setup({ cerror: true }); view();
    expect(screen.getByTestId('r4-tix-error')).toBeTruthy();
    fireEvent.click(screen.getByTestId('r4-tix-retry'));
    expect((st.choice as { retry: ReturnType<typeof vi.fn> }).retry).toHaveBeenCalled();
    cleanup(); setup({ noPage: true, noEvent: true }); view();
    expect(screen.getByTestId('r4-tix-noevent').textContent).toContain('You don’t have an organiser page yet.');
    expect(screen.getByText('Find or create a page').getAttribute('href')).toBeTruthy();
    cleanup(); setup({ noEvent: true }); view();
    expect(screen.getByTestId('r4-tix-noevent').textContent).toContain('This page has no events yet.');
    expect(screen.getByText('Add a night').getAttribute('href')).toBeTruthy();
    cleanup(); st.ticketing = false; setup(); view();
    expect(screen.getByTestId('r4-tix-off').textContent).toContain('Selling tickets is not switched on for your page yet.');
  });
});

describe.each(BOTH)('Stripe status card (flag %s)', (on) => {
  beforeEach(() => { st.flagOn = on; });
  it.each([
    ['none', 'not_started', 'Sell tickets for this night', 'Set up payouts'],
    ['half', 'half', 'Nearly there: 1 of 3 done', 'Finish setting up'],
    ['waiting', 'waiting', 'Stripe is checking your details. This can take a few minutes.', 'Check again'],
  ] as const)('%s', async (s, kind, title, button) => {
    st.stripe = s; setup();
    view();
    const card = await screen.findByTestId('stripe-status-card');
    expect(card.getAttribute('data-kind')).toBe(kind);
    expect(screen.getByTestId('stripe-card-title').textContent).toBe(title);
    expect(screen.getByTestId('stripe-card-go').textContent).toBe(button);
    fireEvent.click(screen.getByTestId('stripe-card-go'));
    expect((await screen.findByTestId('where')).textContent).toContain('o1');
  });
  it('connected or still loading: no card; contributor: no card', async () => {
    st.stripe = 'connected'; setup(); view(); await screen.findByTestId('r4-tix');
    expect(screen.queryByTestId('stripe-status-card')).toBeNull();
    cleanup(); st.stripe = 'loading'; setup(); view(); await screen.findByTestId('r4-tix');
    expect(screen.queryByTestId('stripe-status-card')).toBeNull();
    cleanup(); st.stripe = 'none'; setup({ role: 'contributor' }); view(); await screen.findByTestId('r4-tix');
    expect(screen.queryByTestId('stripe-status-card')).toBeNull();
  });
  it('empty tab shows the card too', () => {
    st.stripe = 'none'; setup({ types: [] }); view();
    expect(screen.getByTestId('stripe-status-card')).toBeTruthy();
  });
});

describe('new look rules (flag ON only)', () => {
  beforeEach(() => { st.flagOn = true; });
  const faces: Array<[string, () => void]> = [
    ['ready', () => { st.stripe = 'none'; setup(); }],
    ['empty', () => { st.stripe = 'none'; setup({ types: [] }); }],
    ['failed', () => setup({ error: true })],
    ['no event', () => setup({ noEvent: true })],
    ['off', () => { st.ticketing = false; setup(); }],
  ];
  it.each(faces)('%s: V2 marker, no old r4 classes, no old accent, every h1/h2 coloured #1d0a03', async (_n, go) => {
    go();
    const { container } = view();
    await waitFor(() => expect(container.querySelector('[data-v2="1"]')).toBeTruthy());
    expect(container.innerHTML).not.toMatch(/class="[^"]*r4-/);
    expect(container.innerHTML.toLowerCase()).not.toContain('c2410c');
    // The Weekly frame's title takes its colour from the shared look (.evs-l1); the rest set it inline.
    for (const h of Array.from(container.querySelectorAll('h1,h2'))) if (!h.classList.contains('evs-l1')) expect((h as HTMLElement).style.color).toBe('rgb(29, 10, 3)');
  });
  it('ready: the one big button is Price and batches (no share command exists here), going to the prices page', async () => {
    setup();
    view();
    const btn = await screen.findByTestId('r4-tix-primary');
    expect(btn.textContent).toBe('Price and batches');
    expect(btn.getAttribute('href')).toContain('/events/s1/prices');
  });
  it('stripe hero: the big button is dark and 52px tall', async () => {
    st.stripe = 'none'; setup();
    view();
    const go = await screen.findByTestId('stripe-card-go');
    expect(go.style.minHeight).toBe('52px');
    expect(go.style.background).toBe('rgb(29, 10, 3)');
  });
  it('flag OFF: no data-v2 anywhere', async () => {
    st.flagOn = false; setup();
    const { container } = view();
    await screen.findByTestId('r4-tix');
    expect(container.querySelector('[data-v2]')).toBeNull();
  });
});

describe('flag OFF markup is unchanged (snapshots recorded from main before the build)', () => {
  it.each([
    ['ready', () => { st.stripe = 'none'; setup(); }],
    ['empty', () => setup({ types: [] })],
    ['draft', () => setup({ types: [], row: rowFor('draft', 'one_off', ['2026-11-20']) })],
    ['off', () => { st.ticketing = false; setup(); }],
  ] as Array<[string, () => void]>)('%s', async (_n, go) => {
    go();
    const { container } = view();
    await waitFor(() => expect(container.firstElementChild).toBeTruthy());
    await screen.findByTestId(_n === 'ready' ? 'r4-tix' : _n === 'off' ? 'r4-tix-off' : 'r4-tix-empty');
    expect(container.innerHTML).toMatchSnapshot();
  });
});
