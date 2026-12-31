// @vitest-environment jsdom
// Organiser app, job B: Refunds (one send, late replies, refusals), Money (one case per shape), Add someone.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const TODAY = '2027-01-08';
const h = vi.hoisted(() => ({
  role: 'owner', error: false, series: [] as Record<string, unknown>[],
  sold: {} as Record<string, number | null>, asks: {} as Record<string, unknown[]>, asksFail: false,
  money: {} as Record<string, unknown>, moneyFail: false,
  refund: vi.fn(), decline: vi.fn(), csv: vi.fn(), askRead: vi.fn(),
  add: {} as Record<string, unknown>, addArgs: [] as unknown[],
}));
vi.mock('@/lib/featureFlags', async (orig) => { const r = await orig<typeof import('@/lib/featureFlags')>(); return { ...r, flags: { ...r.flags, organiserTicketing: true } }; });
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
const page = () => ({ id: 'o1', name: 'Sabor Nights', role: h.role, series: h.series });
const home = () => ({ today: TODAY, organisers: [page()] });
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: home(), isPending: false }) }));
vi.mock('../../r4/EventChoice', async () => {
  const { rowsOf } = await import('../../data/home');
  return { useEventChoice: () => ({ rows: h.error ? [] : rowsOf(home() as never, 'o1'), today: TODAY, page: page(), loading: false, error: h.error, retry: () => {} }) };
});
vi.mock('../../dash/pastNights', () => ({
  fetchNightCountBatched: async (_s: string, occ: string) => { if (h.sold[occ] === null) throw new Error('counts'); return { cameIn: 0, ticketsSold: h.sold[occ] ?? 0 }; },
}));
vi.mock('../../events/raffle/raffleApi', () => ({
  raffleNightsQueryKey: (id: string) => ['raffle', id],
  fetchRaffleNightsBatched: async (id: string) => ({ kind: 'ok', read: { nights: ((h.series.find((s) => s.id === id)?.all ?? []) as string[]).map((d) => ({ occurrenceId: `${id}-${d}`, date: d })) } }),
}));
vi.mock('../../tickets/requestsApi', () => ({
  fetchRefundRequests: async (occ: string) => { h.askRead(occ); if (h.asksFail) throw new Error('offline'); return h.asks[occ] ?? []; },
  declineRefundRequest: (id: string) => h.decline(id),
}));
vi.mock('../../r4/r4MoneyApi', () => ({
  nightMoneyQueryKey: (u: string, id: string) => ['r4-night-money', u, id],
  fetchNightMoney: async (id: string) => { if (h.moneyFail) throw new Error('offline'); return h.money[id] ?? { kind: 'none' }; },
}));
vi.mock('../../../tickets/ticketsApi', async (orig) => ({
  ...(await orig<typeof import('../../../tickets/ticketsApi')>()),
  refundOrder: (id: string) => h.refund(id), fetchStripeAccount: async () => null,
  fetchSeriesTypes: async () => [{ id: 't1', name: 'Early bird' }], fetchOrders: async () => [],
}));
vi.mock('../../tickets/salesReportModel', () => ({ guestListCsv: () => ({ csv: 'x', rows: 1 }), csvFileName: (n: string) => n, downloadGuestCsv: (...a: unknown[]) => h.csv(...a) }));
vi.mock('../../../team/useAddSomeone', () => ({ useAddSomeone: (a: unknown) => { h.addArgs.push(a); return h.add; } }));

import { OrgRefundsScreen } from '../OrgRefundsScreen';
import { OrgMoneyScreen } from '../OrgMoneyScreen';
import { OrgAddScreen } from '../OrgAddScreen';

const night = (id: string, date: string) => ({ occurrence_id: `${id}-${date}`, occurrence_date: date, lifecycle_status: 'scheduled', materialised_start_utc: `${date}T20:00:00Z` });
const ev = (id: string, name: string, next: string[] = [], all: string[] = next) => ({ id, name, slug: id, format: 'recurring', category: 'party', lifecycle_status: 'live', default_cover_image_url: 'x', upcoming_count: next.length, next_dates: next.map((d) => night(id, d)), all });
// A fresh request id per test: an answered ask stays off the list for the whole visit (module memory).
let n = 0;
const ask = (over: Record<string, unknown> = {}) => { n += 1; return { requestId: `r${n}`, orderId: `ord${n}`, buyerName: 'Bea', ticketLabel: '', quantity: 1, amountPence: 1000, currency: 'gbp', nightDate: '2027-01-10', askedAt: '2027-01-06T10:00:00Z', ...over }; };
const m = (id: string, date: string, netPence: number, over: Record<string, unknown> = {}) => ({ occurrenceId: `${id}-${date}`, date, grossPence: netPence, feesPence: 0, refundedPence: 0, netPence, ordersPaid: 1, ordersRefunded: 0, ordersDisputed: 0, ticketsSold: 1, ...over });
const ok = (nights: unknown[], over: Record<string, unknown> = {}) => ({ kind: 'ok', nights, truncated: false, noNight: null, ...over });
function Where() { const l = useLocation(); return <output data-testid="where">{l.pathname + l.search}</output>; }
const mount = (el: ReactNode, path = '/x') => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 1 } } })}>
    <MemoryRouter initialEntries={[path]}><Routes><Route path="*" element={el} /></Routes><Where /></MemoryRouter>
  </QueryClientProvider>,
);
const where = () => screen.getByTestId('where').textContent;

beforeEach(() => {
  Object.assign(h, { role: 'owner', error: false, series: [ev('s1', 'Friday Sensual', ['2027-01-10'])], sold: { 's1-2027-01-10': 4 }, asks: {}, asksFail: false, money: {}, moneyFail: false, addArgs: [] });
  for (const f of [h.refund, h.decline, h.csv, h.askRead]) f.mockReset();
  h.add = { ctx: { loading: false, failed: false, organisers: [1] }, organiser: { id: 'o1' }, pageName: 'Sabor Nights', allowed: true, full: false, serverFull: false, results: undefined, confirming: null, whatsapp: vi.fn(), copy: vi.fn(), confirm: vi.fn(), add: vi.fn(), searchAgain: vi.fn(), minting: false, adding: false, message: '' };
});
afterEach(cleanup);

describe('Refunds', () => {
  const one = () => { h.asks = { 's1-2027-01-10': [ask()] }; };
  it('Refund: asked twice, one send however often it is tapped, then off the list', async () => {
    one();
    let answer: (v: unknown) => void = () => {};
    h.refund.mockImplementation(() => new Promise((r) => { answer = r; }));
    mount(<OrgRefundsScreen />);
    expect((await screen.findByTestId('oa-ask')).textContent).toContain('1 ticket \u00b7 \u00a310 \u00b7 asked 2 days ago');
    fireEvent.click(screen.getByTestId('oa-refund'));
    expect(h.refund).not.toHaveBeenCalled();
    const yes = screen.getByTestId('oa-refund-yes');
    fireEvent.click(yes); fireEvent.click(yes);
    expect((yes as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByText('Keep the order') as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { answer({ kind: 'ok', value: null }); });
    expect(h.refund.mock.calls).toEqual([[`ord${n}`]]);
    expect(screen.queryByTestId('oa-ask')).toBeNull();
    expect(screen.getByTestId('oa-refunds').textContent).toContain('Refund started.');
    expect(screen.getByTestId('oa-refunds-empty')).toBeTruthy();
  });
  it('a refund that lands after the screen closed stays answered when it opens again', async () => {
    one();
    let answer: (v: unknown) => void = () => {};
    h.refund.mockImplementation(() => new Promise((r) => { answer = r; }));
    const v = mount(<OrgRefundsScreen />);
    fireEvent.click(await screen.findByTestId('oa-refund'));
    fireEvent.click(screen.getByTestId('oa-refund-yes'));
    v.unmount();
    await act(async () => { answer({ kind: 'ok', value: null }); });
    mount(<OrgRefundsScreen />);
    expect(await screen.findByTestId('oa-refunds-empty')).toBeTruthy();
  });
  it.each([
    ['no answer', { kind: 'failed', reason: null }, 'No answer'],
    ['Stripe refused', { kind: 'failed', reason: 'stripe_error' }, 'Stripe said no'],
  ])('refund fails (%s): the ask stays, says why, can be sent again', async (_n, out, words) => {
    one();
    h.refund.mockResolvedValue(out);
    mount(<OrgRefundsScreen />);
    fireEvent.click(await screen.findByTestId('oa-refund'));
    fireEvent.click(screen.getByTestId('oa-refund-yes'));
    expect((await screen.findByRole('alert')).textContent).toContain(words);
    expect((screen.getByTestId('oa-refund-yes') as HTMLButtonElement).disabled).toBe(false);
  });
  it.each([
    ['declined', { ok: true }, false], ['closed elsewhere', { ok: false, reason: 'not_open' }, false], ['no signal', { ok: false, reason: 'network' }, true],
  ])('Decline (%s)', async (_n, out, stays) => {
    one();
    h.decline.mockResolvedValue(out);
    mount(<OrgRefundsScreen />);
    fireEvent.click(await screen.findByTestId('oa-decline'));
    expect(screen.getByTestId('oa-ask').textContent).toContain('Decline this request? The buyer is not refunded.');
    await act(async () => { fireEvent.click(screen.getByTestId('oa-decline-yes')); });
    expect(!!screen.queryByTestId('oa-ask')).toBe(stays);
    expect(h.refund).not.toHaveBeenCalled();
  });
  it('asks about nights that sold (or whose count failed), 14 days back; never unsold or older ones', async () => {
    const all = ['2026-12-01', '2026-12-25', '2027-01-01', '2027-01-10', '2027-03-05'];
    h.series = [ev('s1', 'Friday Sensual', ['2027-01-10'], all)];
    h.sold = { 's1-2026-12-01': 9, 's1-2026-12-25': null, 's1-2027-01-01': 0, 's1-2027-01-10': 2, 's1-2027-03-05': 1 };
    mount(<OrgRefundsScreen />);
    await waitFor(() => expect(h.askRead.mock.calls.map((c) => c[0]).sort()).toEqual(['s1-2026-12-25', 's1-2027-01-10', 's1-2027-03-05']), { timeout: 4000 });
  });
  it('nothing left on the order: Refund is off with the reason', async () => {
    h.asks = { 's1-2027-01-10': [ask({ amountPence: 0 })] };
    mount(<OrgRefundsScreen />);
    expect(((await screen.findByTestId('oa-refund')) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId('oa-ask').textContent).toContain('Nothing left to refund');
  });
  it('the read fails: the error with Try again, never "nobody is waiting"', async () => {
    h.asksFail = true;
    mount(<OrgRefundsScreen />);
    expect(await screen.findByTestId('oa-error')).toBeTruthy();
    expect(screen.queryByTestId('oa-refunds-empty')).toBeNull();
  });
  it.each(['manager', 'contributor'])('%s: told the owner handles money, nothing is read', (role) => {
    h.role = role; one();
    mount(<OrgRefundsScreen />);
    expect(screen.getByTestId('oa-owner-only')).toBeTruthy();
    expect(h.askRead).not.toHaveBeenCalled();
  });
});

describe('Money', () => {
  const rows = () => screen.queryAllByTestId('oa-money-row').map((r) => r.textContent);
  it('nights that sold: upcoming soonest first, then the past newest first; unsold ones left out', async () => {
    h.series = [ev('s1', 'Friday Sensual'), ev('s2', 'Sunday Social')];
    h.money = {
      s1: ok([m('s1', '2027-01-15', 40800), m('s1', '2026-12-18', 5000), m('s1', '2026-12-25', 0, { ordersPaid: 0 })]),
      s2: ok([m('s2', '2027-01-10', 6000), m('s2', '2027-01-01', 0, { ordersPaid: 0, ordersRefunded: 1 })]),
    };
    mount(<OrgMoneyScreen />);
    await waitFor(() => expect(rows()).toHaveLength(4));
    expect(rows()).toEqual(['Sunday SocialSun 10 Jan\u00a360', 'Friday SensualFri 15 Jan\u00a3408', 'Sunday SocialFri 1 Jan\u00a30', 'Friday SensualFri 18 Dec\u00a350']);
    expect(screen.getAllByTestId('oa-money-row')[0].getAttribute('href')).toBe('/account/p3/tickets?e=s2');
  });
  it('over 100 past nights: the newest 8, the rest one tap away', async () => {
    const days = Array.from({ length: 120 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));
    h.money = { s1: ok(days.map((d) => m('s1', d, 100))) };
    mount(<OrgMoneyScreen />);
    fireEvent.click(await screen.findByTestId('oa-money-all'));
    expect(rows()).toHaveLength(120);
  });
  it('no sales yet: says so, payouts still there, no list to download', async () => {
    h.money = { s1: ok([]) };
    mount(<OrgMoneyScreen />);
    expect(await screen.findByTestId('oa-money-none')).toBeTruthy();
    await waitFor(() => expect(screen.getByTestId('oa-payouts').textContent).toContain('Set up'));
    expect(screen.queryByTestId('oa-buyers')).toBeNull();
  });
  it('tickets good for any night have their own row', async () => {
    h.money = { s1: ok([], { noNight: m('s1', '', 700) }) };
    mount(<OrgMoneyScreen />);
    await waitFor(() => expect(rows()).toEqual(['Friday SensualTickets for any night\u00a37']));
  });
  it('an open ask leads to Refunds; one seller downloads on one tap', async () => {
    h.asks = { 's1-2027-01-10': [ask()] };
    h.money = { s1: ok([m('s1', '2027-01-10', 100)]) };
    mount(<OrgMoneyScreen />);
    expect((await screen.findByTestId('oa-asks')).getAttribute('href')).toBe('/account/p3/refunds');
    const b = screen.getByTestId('oa-buyers');
    fireEvent.click(b); fireEvent.click(b);
    await waitFor(() => expect(h.csv).toHaveBeenCalledTimes(1));
  });
  it('the read fails: the error with Try again, no zero claim', async () => {
    h.moneyFail = true;
    mount(<OrgMoneyScreen />);
    expect(await screen.findByTestId('oa-error', {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.queryByTestId('oa-money-none')).toBeNull();
  });
  it('a manager on an old link sees no amount', () => {
    h.role = 'manager'; h.money = { s1: ok([m('s1', '2027-01-10', 40800)]) };
    mount(<OrgMoneyScreen />);
    expect(screen.getByTestId('oa-money').textContent).not.toContain('\u00a3');
  });
});

describe('Add someone', () => {
  it('no role yet: nothing is sent, says what to do', () => {
    mount(<OrgAddScreen />);
    fireEvent.click(screen.getByTestId('add-whatsapp')); fireEvent.click(screen.getByTestId('add-copy-link'));
    expect(h.add.whatsapp).not.toHaveBeenCalled();
    expect(h.add.copy).not.toHaveBeenCalled();
    expect(screen.getByTestId('oa-add-hint')).toBeTruthy();
  });
  it('Door: the buttons open the one-night door link, never a manager link', () => {
    mount(<OrgAddScreen />);
    fireEvent.click(screen.getByTestId('role-chip-door'));
    expect((screen.getByTestId('oa-find-open') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('add-whatsapp'));
    expect(h.add.whatsapp).not.toHaveBeenCalled();
    expect(where()).toBe('/account/p3/you/team/door-invite');
  });
  it('the role and the typed name sit in the address and come back with it, a failed add included', () => {
    const v = mount(<OrgAddScreen />);
    fireEvent.click(screen.getByTestId('role-chip-manager'));
    fireEvent.click(screen.getByTestId('oa-find-open'));
    fireEvent.change(screen.getByTestId('add-search'), { target: { value: 'Pri' } });
    const kept = where()!;
    v.unmount();
    h.add.error = 'That did not work.';
    mount(<OrgAddScreen />, kept);
    expect((screen.getByTestId('add-search') as HTMLInputElement).value).toBe('Pri');
    expect(screen.getByTestId('role-chip-manager').getAttribute('aria-checked')).toBe('true');
  });
});
