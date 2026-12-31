// @vitest-environment jsdom
// Organiser app, job D: every cancelled night listed on Events can be refunded where its row leads; a failed home
// read; the rows the drawing leaves out; the Switch panel; the day after on Events.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const TODAY = '2027-01-08';
const h = vi.hoisted(() => ({
  series: {} as Record<string, unknown>, dates: [] as Record<string, unknown>[], role: 'owner', homeError: false, retryHome: vi.fn(),
  past: {} as Record<string, unknown>, door: {} as Record<string, unknown>, doorCalls: [] as unknown[], refundedFor: [] as string[],
}));
vi.mock('@/lib/featureFlags', async (orig) => { const r = await orig<typeof import('@/lib/featureFlags')>(); return { ...r, flags: { ...r.flags, organiserTicketing: true, organiserCancelRefund: true, organiserEditorV2: true } }; });
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/hooks/useIsAdmin', () => ({ useIsAdmin: () => ({ isAdmin: false }) }));
const page = () => ({ id: 'o1', name: 'Sabor Nights', role: h.role, series: [h.series] });
const home = () => ({ today: TODAY, organisers: [page()] });
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => (h.homeError ? { data: undefined, isPending: false, isError: true, refetch: h.retryHome } : { data: home(), isPending: false, isError: false }) }));
vi.mock('../../r4/EventChoice', async () => {
  const { rowsOf } = await import('../../data/home');
  return { useEventChoice: () => (h.homeError ? { rows: [], today: TODAY, page: null } : { rows: rowsOf(home() as never, 'o1'), today: TODAY, page: page(), loading: false, error: false, retry: () => {} }) };
});
vi.mock('../../r4/useRowOnAnyPage', async () => {
  const { rowsOf } = await import('../../data/home');
  return { useRowOnAnyPage: () => (h.homeError ? { page: null, row: null, waiting: false } : { page: page(), row: rowsOf(home() as never, 'o1')[0], waiting: false }) };
});
vi.mock('../../r4/r4Notices', () => ({ RemovedToast: () => null, confirmationOf: () => null, HomeNotices: () => null, useNoPageRedirect: () => ({ loading: false, to: null }) }));
vi.mock('../../r4/R4HomeBell', () => ({ R4JobsProvider: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('../../shell/useNewEventPath', () => ({ useNewEventPath: () => () => '/new' }));
vi.mock('../../data/sessions', () => ({ useDateProgramme: () => ({ data: undefined }), draftsOf: () => [] }));
vi.mock('@/components/account/profiles/ProfileSwitcher', () => ({ default: () => null }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../dash/pastNights', () => ({
  usePastNights: () => ({ loading: false, failed: false, nights: [], ...h.past }),
  fetchDoorNight: async (_s: string, occ: string | null) => { h.doorCalls.push(occ); return { result: 'ok', inCount: 12, totalCount: 40, rows: [], ...h.door }; },
}));
vi.mock('../../screens/Toast', () => ({ useToast: () => ({ node: null, show: () => {} }) }));
vi.mock('../../screens/EventPage', () => ({ WorkspaceGate: ({ children }: { children: (ws: unknown, place: null) => ReactNode }) => <>{children({ series: { id: 's1', name: 'Friday Sensual', version: 3, lifecycle_status: 'live', format: 'recurring' }, dates: h.dates, organiserIds: ['o1'] }, null)}</> }));
vi.mock('../useRefundAsks', () => ({ askWords: () => '', useRefundAsks: () => ({ asks: [], failed: false, retry: () => {} }) }));
vi.mock('../../door/refundData', async (orig) => {
  const sum = async (_s: string, occ: string) => { h.refundedFor.push(occ); return { kind: 'ok', nightCancelled: true, ordersToRefund: 2, penceToRefund: 3000, freeOrdersToEnd: 0, orders: [{ orderId: `a-${occ}`, firstName: 'Bea', tickets: 1, remainingPence: 3000, refunded: false, mixedNights: false }] }; };
  return { ...(await orig<typeof import('../../door/refundData')>()), fetchNightRefundSummary: sum, fetchNightRefundSummaryBatched: sum };
});

import { OrgEventScreen } from '../OrgEventScreen';
import { OrgEventsScreen } from '../OrgEventsScreen';
import { OrgSwitchPanel } from '../OrgSwitchPanel';

const row = (date: string, over: Record<string, unknown> = {}) => ({ occurrence_id: `occ-${date}`, occurrence_date: date, end_date: date, lifecycle_status: 'scheduled', materialised_start_utc: `${date}T20:00:00+00:00`, ...over });
const off = (date: string) => row(date, { lifecycle_status: 'cancelled' });
type Row = ReturnType<typeof row>;
/** `older`: dates only the event's own read has (the home read lists nothing before today). */
const set = (next: Row[], cancelled: Row[] = [], older: Row[] = []) => {
  h.series = { id: 's1', name: 'Friday Sensual', slug: 's1', format: 'recurring', category: 'party', lifecycle_status: 'live', default_cover_image_url: 'x', upcoming_count: next.length, next_dates: next, home_cancelled_nights: cancelled };
  h.dates = [...older, ...next, ...cancelled].map((d) => ({ id: d.occurrence_id, occurrence_date: d.occurrence_date, lifecycle_status: d.lifecycle_status }));
};
const mount = (el: ReactNode, path = '/x') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={[path]}>{el}</MemoryRouter></QueryClientProvider>,
);
const event = () => mount(<OrgEventScreen draft={null} />);
const lastNight = (over: Record<string, unknown> = {}) => ({ key: 'k', seriesId: 's1', name: 'Friday Sensual', occurrenceId: 'occ-2027-01-07', date: '2027-01-07', cancelled: false, cameIn: 38, ticketsSold: 40, ...over });
beforeEach(() => { set([row('2027-01-15')]); h.role = 'owner'; h.homeError = false; h.retryHome.mockReset(); h.past = {}; h.door = {}; h.doorCalls = []; h.refundedFor = []; });
afterEach(cleanup);

describe('review F1: one refund block per cancelled night', () => {
  const cases: [string, () => void, string[]][] = [
    ['next night on, a later one cancelled', () => set([row('2027-01-15')], [off('2027-01-22')]), ['CANCELLED, FRI 22 JAN']],
    ['cancelled yesterday, next one on', () => set([row('2027-01-15')], [], [off('2027-01-07')]), ['CANCELLED, THU 7 JAN']],
    ['cancelled yesterday, no dates left', () => set([], [], [off('2027-01-07')]), ['CANCELLED, THU 7 JAN']],
    ['on tonight, two later ones cancelled', () => set([row(TODAY)], [off('2027-01-15'), off('2027-01-22')]), ['CANCELLED, FRI 15 JAN', 'CANCELLED, FRI 22 JAN']],
    ['three past ones do not push out the ones Events lists', () => set([row('2027-01-15')], [off('2027-01-29')], [off('2027-01-07'), off('2027-01-06'), off('2027-01-05')]),
      ['CANCELLED, FRI 29 JAN', 'CANCELLED, THU 7 JAN', 'CANCELLED, WED 6 JAN', 'CANCELLED, TUE 5 JAN']],
  ];
  it.each(cases)('%s', async (_n, arrange, want) => {
    arrange();
    event();
    await waitFor(() => expect(screen.queryAllByTestId('r4-refund-night').map((e) => e.textContent)).toEqual(want));
    expect(screen.getAllByTestId('r4-refund-all')).toHaveLength(want.length);
  });
  it('the next night itself is cancelled: the card names it, the block does not', async () => {
    set([], [off('2027-01-15')]);
    event();
    await screen.findByTestId('r4-refund-all');
    expect(screen.queryByTestId('r4-refund-night')).toBeNull();
  });
  it('put back on since the home read: no block, no read', async () => {
    set([row('2027-01-15')], [off('2027-01-22')]);
    h.dates = h.dates.map((d) => ({ ...d, lifecycle_status: 'scheduled' }));
    event();
    await screen.findByTestId('oa-event');
    expect(h.refundedFor).toEqual([]);
  });
  it.each(['manager', 'contributor'])('%s: no block, no amount, no read', async (role) => {
    h.role = role;
    set([], [off('2027-01-15')]);
    event();
    expect(await screen.findByText('Only the owner handles money.')).toBeTruthy();
    expect(h.refundedFor).toEqual([]);
    expect(screen.getByTestId('oa-event').textContent).not.toContain('\u00a3');
  });
  it('every row on Events that says "to refund" leads to a block for that night', async () => {
    set([row('2027-01-15')], [off('2027-01-22'), off('2027-01-29'), off('2027-02-05')]);
    mount(<OrgEventsScreen />);
    await waitFor(() => expect(screen.queryAllByText('2 orders to refund')).toHaveLength(3));
    cleanup();
    event();
    await waitFor(() => expect(screen.queryAllByTestId('r4-refund-all')).toHaveLength(3));
  });
});

describe('a failed home read', () => {
  beforeEach(() => { set([], [off('2027-01-15')]); h.homeError = true; });
  it('Tickets and prices: the error with Try again, not an endless wait (review F6)', () => {
    mount(<OrgEventScreen draft={null} />, '/x?view=tickets');
    expect(screen.queryByTestId('oa-tickets-loading')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(h.retryHome).toHaveBeenCalledTimes(1);
  });
  it('refunds: could not check, never "only the owner"', () => {
    event();
    expect(screen.getByTestId('oa-home-error')).toBeTruthy();
    expect(screen.queryByText('Only the owner handles money.')).toBeNull();
  });
});

describe('which rows an event has', () => {
  const rows = () => ['oa-edit', 'oa-tickets', 'oa-people', 'oa-guests', 'oa-raffle', 'oa-cancel', 'oa-past-row'].filter((t) => screen.queryByTestId(t)).map((t) => t.slice(3));
  const all = ['edit', 'tickets', 'people', 'guests', 'raffle', 'cancel', 'past-row'];
  const cases: [string, Record<string, unknown>, Record<string, unknown>, string[]][] = [
    ['has run before, with a raffle (event-fri)', { nights: [lastNight({ date: '2027-01-01' })], raffle: true }, {}, all],
    ['has run before, no raffle', { nights: [lastNight({ date: '2027-01-01' })], raffle: false }, {}, all.filter((r) => r !== 'raffle')],
    ['never ran, some coming (event-sun)', { raffle: false }, {}, ['edit', 'tickets', 'people', 'cancel']],
    ['first event, nobody yet (event-mine)', { raffle: false }, { totalCount: 0, inCount: 0 }, ['edit', 'tickets']],
    ['first event with a raffle', { raffle: true }, { totalCount: 0, inCount: 0 }, ['edit', 'tickets', 'raffle']],
    ['the past could not be read: nothing is hidden', { failed: true }, { totalCount: 0 }, all],
  ];
  it.each(cases)('%s', async (_n, past, door, want) => {
    h.past = past; h.door = door;
    event();
    await waitFor(() => expect(rows()).toEqual(want));
  });
  it.each([[0, false], [12, true], [null, true]])('tonight, %s in: See who is in = %s', async (inCount, want) => {
    set([row(TODAY)]);
    h.door = { inCount };
    event();
    await waitFor(() => expect(!!screen.queryByText('See who is in')).toBe(want));
  });
  it('last night\u2019s people are not listed under a cancelled next night (review F4)', async () => {
    set([], [off('2027-01-15')]);
    h.past = { nights: [lastNight()] };
    event();
    await screen.findByText('40');
    expect(h.doorCalls).toEqual(['occ-2027-01-15']);
    expect(screen.getByTestId('oa-event').getAttribute('data-state')).toBe('cancelled');
  });
});

it('the day after, on Events: the event\u2019s own next date is not listed again', async () => {
  h.past = { nights: [lastNight()] };
  mount(<OrgEventsScreen />);
  expect(screen.getByTestId('oa-hero').textContent).toContain('38 came in');
  expect(screen.queryByTestId('oa-coming')).toBeNull();
  expect(screen.queryByText('COMING UP')).toBeNull();
  expect(screen.getByText('Share your next event')).toBeTruthy();
});

describe('the Switch panel', () => {
  const area = (key: string, role: string, over: Record<string, unknown> = {}) => ({ key, role, name: '', have: 'added', status: null, left: null, ...over });
  const panel = (over: Record<string, unknown> = {}) => {
    const p = { state: 'ready', current: 'organiser', rows: [], allTo: '/a', onGo: vi.fn((_t: string, e: { preventDefault: () => void }) => e.preventDefault()), onAdd: vi.fn(), onClose: vi.fn(), onRetry: vi.fn(), ...over };
    mount(<OrgSwitchPanel {...(p as unknown as Parameters<typeof OrgSwitchPanel>[0])} />);
    return p;
  };
  it('rows as drawn: this page, the profile to finish, then what can be added', () => {
    const p = panel({ rows: [
      area('dancer', 'dancer', { name: 'Ana', to: '/home', left: '2 answers left' }), area('o1', 'organiser', { name: 'Sabor Nights', current: true, to: '/o1' }),
      area('o2', 'organiser', { name: 'Bachata Brighton', to: '/o2' }), area('teacher', 'teacher', { have: 'none' }), area('dj', 'dj', { have: 'no' }),
    ] });
    expect([...document.querySelectorAll('.oa-li')].map((e) => e.textContent)).toEqual([
      'Sabor NightsOrganiserShowing', 'AnaDancer. Finish your profile, 2 answers left.Finish', 'Bachata BrightonOrganiser\u203a',
      'TeacherGet booked for classes\u203a', 'DJGet booked for events\u203a',
    ]);
    fireEvent.click(screen.getByTestId('oa-switch-o2'));
    expect((p.onGo as ReturnType<typeof vi.fn>).mock.calls[0][0]).toBe('/o2');
    fireEvent.click(screen.getByTestId('oa-switch-add-dj'));
    expect(p.onAdd).toHaveBeenCalledWith('dj');
    fireEvent.click(screen.getByTestId('oa-switch-here'));
    expect(p.onClose).toHaveBeenCalled();
  });
  it('loading says so; failed offers Try again', () => {
    panel({ state: 'loading' });
    expect(screen.getByRole('status').textContent).toContain('Loading');
    cleanup();
    const p = panel({ state: 'error' });
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(p.onRetry).toHaveBeenCalled();
  });
});
