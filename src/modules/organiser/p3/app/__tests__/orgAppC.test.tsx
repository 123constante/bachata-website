// @vitest-environment jsdom
// Organiser app, job C: a festival that is running, over or cancelled, on every screen that reads its dates;
// and a stop-sales reply that never came. The fix cases (17) failed on the code before job C; the rest pin what already worked.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const TODAY = '2027-01-08';
const h = vi.hoisted(() => ({ series: {} as Record<string, unknown>, dates: [] as Record<string, unknown>[], money: [] as unknown[], types: [] as unknown[], stop: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => { const r = await orig<typeof import('@/lib/featureFlags')>(); return { ...r, flags: { ...r.flags, organiserTicketing: true, organiserCancelRefund: true } }; });
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false }) }));
const page = () => ({ id: 'o1', name: 'Sabor Nights', role: 'owner', series: [h.series] });
const home = () => ({ today: TODAY, organisers: [page()] });
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: home(), isPending: false }) }));
vi.mock('../../r4/EventChoice', async () => {
  const { rowsOf } = await import('../../data/home');
  return { useEventChoice: () => ({ rows: rowsOf(home() as never, 'o1'), today: TODAY, page: page(), loading: false, error: false, retry: () => {} }) };
});
vi.mock('../../r4/useRowOnAnyPage', () => ({ useRowOnAnyPage: () => ({ page: page(), row: null, waiting: false }) }));
vi.mock('../../r4/r4Notices', () => ({ RemovedToast: () => null }));
vi.mock('../../r4/R4NightRefund', () => ({ R4NightRefund: ({ occurrenceId }: { occurrenceId: string }) => <p data-testid="refund-block">{occurrenceId}</p> }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
const doorSays = vi.hoisted(() => ({ result: 'ok' }));
vi.mock('../../dash/pastNights', () => ({ usePastNights: () => ({ loading: false, nights: [] }), fetchDoorNight: async () => ({ result: doorSays.result, inCount: 12, totalCount: 40, rows: [] }) }));
vi.mock('../../screens/Toast', () => ({ useToast: () => ({ node: null, show: () => {} }) }));
vi.mock('../../screens/EventPage', () => ({ WorkspaceGate: ({ children }: { children: (ws: unknown, place: null) => ReactNode }) => <>{children({ series: { id: 's1', name: 'Winter Fest', version: 3, lifecycle_status: 'live', format: 'festival' }, dates: h.dates }, null)}</> }));
vi.mock('../../data/eventPage', () => ({ cancelPlan: () => null }));
vi.mock('../useRefundAsks', () => ({ askWords: () => '', useRefundAsks: () => ({ asks: [], failed: false, retry: () => {} }) }));
vi.mock('../../r4/r4MoneyApi', () => ({ nightMoneyQueryKey: (u: string, id: string) => ['m', u, id], fetchNightMoney: async () => ({ kind: 'ok', nights: h.money, truncated: false, noNight: null }) }));
vi.mock('../../../tickets/ticketsBatch', () => ({ setTicketStatuses: (...a: unknown[]) => h.stop(...a) }));
vi.mock('../../tickets/data', async (orig) => ({
  ...(await orig<typeof import('../../tickets/data')>()),
  useStripe: () => ({ state: null }),
}));
// The reads themselves, not the hook: a mocked hook hid that this screen read the wrong shape and crashed.
vi.mock('../../../tickets/ticketsApi', async (orig) => ({
  ...(await orig<typeof import('../../../tickets/ticketsApi')>()),
  fetchSeriesTypes: async () => h.types,
  fetchSalesSummary: async () => [],
}));

import { OrgEventScreen } from '../OrgEventScreen';
import { OrgMoneyScreen } from '../OrgMoneyScreen';
import { nightEndsOf, orgNightsOf } from '../../data/home';
import { eventDateLine } from '../../tickets/model';
import { eventStartOf } from '../../../tickets/ticketModel';
import { attentionItems } from '../../../shared/homeModel';
import { liveTonightIds } from '@/lib/accountRouting';

/** One row exactly as organiser_home_v1 sends it (production, 2026-12-31). */
const row = (date: string, end: string, over: Record<string, unknown> = {}) => ({
  occurrence_id: `occ-${date}`, occurrence_date: date, end_date: end, lifecycle_status: 'scheduled', materialised_start_utc: `${date}T20:00:00+00:00`,
  version: 1, has_own_changes: false, venue_id: null, venue_name: null, cancellation_reason_label: null, ...over,
});
const off = { lifecycle_status: 'cancelled' };
const set = (next: ReturnType<typeof row>[], cancelled: ReturnType<typeof row>[] = []) => {
  h.series = { id: 's1', name: 'Winter Fest', slug: 's1', format: 'festival', category: 'festival', lifecycle_status: 'live', default_cover_image_url: 'x', upcoming_count: next.length, next_dates: next, home_cancelled_nights: cancelled };
  h.dates = [...next, ...cancelled].map((d) => ({ id: d.occurrence_id, occurrence_date: d.occurrence_date, lifecycle_status: d.lifecycle_status }));
};
const mount = (el: ReactNode, path = '/x') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={[path]}>{el}</MemoryRouter></QueryClientProvider>,
);
const RUNNING = row('2027-01-07', '2027-01-09');
// P939: the server answers not_allowed for an event with no ticket of this page's, which is not "no night".
describe('People coming on an event with no tickets', () => {
  it.each(['people', 'whoin'])('%s says there are no tickets, not that no night is coming', async (view) => {
    doorSays.result = 'not_allowed';
    set([RUNNING]);
    mount(<OrgEventScreen draft={null} />, `/x?view=${view}`);
    expect(await screen.findByText('No tickets from your page on this event, so there is no list.')).toBeTruthy();
    expect(screen.queryByText(/No night coming up/)).toBeNull();
    doorSays.result = 'ok';
  });
});

const type = (id: string, status: string) => ({ id, name: id, pricePence: 1000, status });
beforeEach(() => { set([]); h.money = []; h.types = [type('Early bird', 'on_sale')]; h.stop.mockReset(); });
afterEach(cleanup);

describe('the server shapes', () => {
  it('reads end_date on next_dates and home_cancelled_nights, soonest first', () => {
    set([RUNNING, row('2027-01-20', '2027-01-20')], [row('2027-01-15', '2027-01-16', off)]);
    expect(orgNightsOf(h.series as never, TODAY).map((n) => [n.occurrenceId, n.cancelled, n.on])).toEqual([
      ['occ-2027-01-07', false, true], ['occ-2027-01-15', true, false], ['occ-2027-01-20', false, false],
    ]);
    expect([...nightEndsOf(home() as never)]).toEqual([['occ-2027-01-07', '2027-01-09'], ['occ-2027-01-20', '2027-01-20'], ['occ-2027-01-15', '2027-01-16']]);
  });
  it('an older read without the keys gives no ends', () => {
    expect(nightEndsOf({ organisers: [{ series: [{ next_dates: [{ occurrence_id: 'a', occurrence_date: TODAY }] }] }] }).size).toBe(0);
    expect(nightEndsOf(undefined).size).toBe(0);
  });
});

describe('event screen: the night it is about', () => {
  const state = () => screen.getByTestId('oa-event').getAttribute('data-state');
  it('a running festival that is cancelled: says so, with its refund block', () => {
    set([], [row('2027-01-07', '2027-01-09', off)]);
    mount(<OrgEventScreen draft={null} />);
    expect(state()).toBe('cancelled');
    expect(screen.getByTestId('refund-block').textContent).toBe('occ-2027-01-07');
  });
  it.each([
    ['running', [RUNNING], [], 'tonight'],
    ['cancelled this week, next one stands', [row('2027-01-17', '2027-01-17')], [row('2027-01-10', '2027-01-10', off)], 'cancelled'],
    ['coming', [row('2027-01-10', '2027-01-12')], [], 'next'],
    ['nothing', [], [], 'none'],
  ] as const)('%s', (_n, next, cancelled, want) => {
    set([...next], [...cancelled]);
    mount(<OrgEventScreen draft={null} />);
    expect(state()).toBe(want);
  });
  it('just cancelled: this event\u2019s own read wins over the older home read', () => {
    set([RUNNING]);
    h.dates = [{ id: RUNNING.occurrence_id, occurrence_date: RUNNING.occurrence_date, lifecycle_status: 'cancelled' }];
    mount(<OrgEventScreen draft={null} />);
    expect(state()).toBe('cancelled');
  });
});

describe('Money: a night is past only after its last day', () => {
  it.each([['2027-01-09', false], ['2027-01-07', true]])('ends %s: under PAST = %s', async (end, past) => {
    set([row('2027-01-06', end)]);
    h.money = [{ occurrenceId: 'occ-2027-01-06', date: '2027-01-06', grossPence: 1000, feesPence: 0, refundedPence: 0, netPence: 1000, ordersPaid: 1, ordersRefunded: 0, ordersDisputed: 0, ticketsSold: 1 }];
    mount(<OrgMoneyScreen />);
    await screen.findByTestId('oa-money-row');
    expect(!!screen.queryByText('PAST')).toBe(past);
  });
});

describe('on tonight: the sign-in landing and the notice agree', () => {
  it.each([
    ['day two of three', RUNNING, true],
    ['last day', row('2027-01-06', TODAY), true],
    ['over', row('2027-01-05', '2027-01-07'), false],
    ['starts tomorrow', row('2027-01-09', '2027-01-10'), false],
    ['running, cancelled', { ...RUNNING, ...off }, false],
  ])('%s', (_n, d, on) => {
    set([d]);
    expect(liveTonightIds(home() as never)?.has('o1')).toBe(on);
    expect(attentionItems([h.series as never], TODAY).some((i) => i.kind === 'tonight')).toBe(on);
  });
  it('day two does not repeat day one\u2019s start time', () => {
    set([RUNNING]);
    expect(attentionItems([h.series as never], TODAY)[0].text).toBe('"Winter Fest" is on tonight.');
  });
});

describe('Tickets: the date line and the default close', () => {
  it.each([
    ['running', [RUNNING], 1, 'On now'],
    ['running, more after', [RUNNING, row('2027-02-05', '2027-02-07')], 2, 'On now'],
    ['a past start with no end known is skipped', [{ occurrence_date: '2027-01-07' }, { occurrence_date: '2027-01-10' }], 2, 'Sunday 10 January'],
    ['only a past one', [{ occurrence_date: '2027-01-07' }], 1, 'No upcoming dates'],
    ['series', [row('2027-01-10', '2027-01-10'), row('2027-01-17', '2027-01-17')], 2, 'Next: Sunday 10 January'],
    ['none', [], 0, 'No upcoming dates'],
  ])('%s', (_n, next_dates, upcoming_count, want) => {
    expect(eventDateLine({ next_dates, upcoming_count }, TODAY)).toContain(want);
  });
  it.each([
    ['running', RUNNING, null],
    ['later today', row(TODAY, TODAY), `${TODAY}T20:00:00+00:00`],
    ['begun an hour ago', row(TODAY, TODAY, { materialised_start_utc: `${TODAY}T11:00:00+00:00` }), null],
  ])('Sales close, %s', (_n, d, want) => {
    expect(eventStartOf({ upcoming_count: 1, next_dates: [d] }, new Date(`${TODAY}T12:00:00Z`))).toBe(want);
  });
  it('in summer the stored start is read as the London clock', () => {
    const s = { upcoming_count: 1, next_dates: [row('2027-07-01', '2027-07-01')] }; // 20:00 London = 19:00Z
    expect(eventStartOf(s, new Date('2027-07-01T19:30:00Z'))).toBeNull();
    expect(eventStartOf(s, new Date('2027-07-01T18:30:00Z'))).not.toBeNull();
  });
});

describe('Tickets and prices', () => {
  it('one row per ticket, each with its own status word', async () => {
    h.types = ['on_sale', 'paused', 'sold_out', 'closed', 'draft'].map((s) => type(`T ${s}`, s));
    mount(<OrgEventScreen draft={null} />, '/x?view=tickets');
    await screen.findByText('T on_sale, \u00a310');
    for (const w of ['On sale', 'Paused', 'Sold out', 'Closed', 'Not on sale yet']) expect(screen.getByText(w)).toBeTruthy();
  });
  it('none yet: says what to do, and offers no Stop selling', async () => {
    h.types = [];
    mount(<OrgEventScreen draft={null} />, '/x?view=tickets');
    expect(await screen.findByText(/No tickets yet/)).toBeTruthy();
    expect(screen.queryByTestId('oa-stop')).toBeNull();
  });
});

describe('Stop selling', () => {
  const one = (o: Record<string, unknown>) => async () => [{ id: 't1', ok: false, saved: false, lost: false, reason: null, error: null, ...o }];
  it.each([
    ['reply lost', one({ lost: true }), 'We could not tell if sales stopped. Check the list.'],
    ['threw', async () => { throw new Error('offline'); }, 'We could not tell if sales stopped. Check the list.'],
    ['refused', one({}), 'Could not stop sales. Nothing was changed. Try again.'],
  ])('%s', async (_n, answer, want) => {
    h.stop.mockImplementation(answer);
    mount(<OrgEventScreen draft={null} />, '/x?view=tickets');
    fireEvent.click(await screen.findByTestId('oa-stop'));
    await act(async () => { fireEvent.click(screen.getByTestId('oa-stop-yes')); });
    expect(screen.getByRole('alert').textContent).toBe(want);
  });
});
