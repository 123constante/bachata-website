// @vitest-environment jsdom
// P533 resendSuperseded: a Resend reply older than the latest Resend STARTED for that invite is held while the newer can still succeed.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ requests: vi.fn(), invites: vi.fn(), resend: vi.fn(), role: 'owner' as string }));
const f = vi.hoisted(() => ({ switchPillV2: true, switchSheetV2: true, dashboardSwitchR4: true }));
const homeData = () => ({
  today: '2026-12-20',
  organisers: [{ id: 'p1', name: 'Main', slug: 'p1', avatar_url: null, city_id: null, lifecycle_status: 'live', role: api.role, latest_decision: null, series: [] }],
});
vi.mock('../../data/useP3Data', () => ({ useP3Home: () => ({ data: homeData(), isPending: false, isError: false, refetch: vi.fn() }) }));
vi.mock('../../screens/PageScope', () => ({ usePageScope: () => ({ pageId: 'p1', selected: null, loading: false }) }));
vi.mock('@/modules/organiser/shared/selfServeApi', async (orig) => ({ ...(await orig<typeof import('@/modules/organiser/shared/selfServeApi')>()), fetchIncomingAccessRequests: api.requests }));
vi.mock('../../v2/ClassInvites', async (orig) => ({ ...(await orig<typeof import('../../v2/ClassInvites')>()), fetchWaitingInvites: api.invites, resendClassInvite: api.resend }));
vi.mock('@/components/account/profiles/ProfileSwitcher', () => ({ default: () => null }));
vi.mock('../../data/useP3RefLink', () => ({ useP3RefLink: () => (l: string) => l }));
vi.mock('../../dash/pastNights', () => ({ fetchDoorNight: vi.fn() }));
vi.mock('@/modules/organiser/shared/profileProgress', () => ({ PROFILE_WIZARD_PATH: '/account/o/complete', useProfileProgress: () => ({ data: { publishReady: true, requiredLeft: 0 } }) }));
vi.mock('../../tickets/data', () => ({ organiserOfSeries: () => null, useStripe: () => ({ query: { isSuccess: true, isPending: false, data: null } }) }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  const on: Record<string, boolean> = { organiserTicketing: true, organiserHomeV2: true, organiserMatchHome: true, organiserClassInvites: true, organiserNoTeachersCard: false };
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (typeof k === 'string' && k in f ? f[k as keyof typeof f] : typeof k === 'string' && k in on ? on[k] : (t as Record<string | symbol, unknown>)[k]) }) };
});
const auth = vi.hoisted(() => ({ id: 'u1' as string | null }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: auth.id ? { id: auth.id } : null }) }));
// The app's auth events (sign-out listener) and the save_failed reporter.
const sb = vi.hoisted(() => ({ onAuth: null as null | ((event: string) => void), report: vi.fn() }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ auth: { onAuthStateChange: (cb: (event: string) => void) => { sb.onAuth = cb; return { data: { subscription: { unsubscribe: () => {} } } }; } } }) }));
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: sb.report }));
import { R4HomeMatch } from '../R4HomeMatch';
import { R4HomeTopBar, R4JobsProvider, R4ResendReady } from '../R4HomeBell';
import { resetR4Resend, useR4JobsShared } from '../useR4Jobs';
import { SAVE_TIMEOUT_MS } from '@/modules/organiser/shared/venueAdd';
import { CLOSED_COPY } from '../../v2/ClassInvites';

const invite = (id: string, name: string) => ({ invite_id: id, display_name: name, class_title: 'Beginners', event_name: 'Bachata Fridays', next_date: '2026-12-26', status: 'open' });
const choice = { loading: false, error: false, noPage: false, retry: () => {}, page: { id: 'p1', role: 'owner' }, rows: [], today: '2026-12-20', eventId: null, event: null, choose: () => {} } as never;
function Hero() { return <R4HomeMatch c={choice} clock="before" last={null} jobs={useR4JobsShared()} />; }
const newQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
/** Home = the provider with top bar and hero; `on` false = left Home (pushed page); the sheet host is R4Shell's, outside the provider. */
const tree = (qc: QueryClient, on: boolean, shell = true): ReactNode => (
  <QueryClientProvider client={qc}><MemoryRouter>{shell && <><R4JobsProvider on={on}>{on && <><R4HomeTopBar /><Hero /></>}</R4JobsProvider><R4ResendReady on={on} /></>}</MemoryRouter></QueryClientProvider>
);
const heroButton = () => screen.findByText('Resend', { selector: '[data-testid="r4-home-primary"]' });
const SENT = 'Send this to Marco';
/** Every call's resolver, in tap order. */
let calls: ((v: { token: string }) => void)[] = [];
const sheetText = () => (screen.getByTestId('class-invite-message') as HTMLTextAreaElement).value;
afterEach(() => { cleanup(); resetR4Resend(); vi.clearAllMocks(); vi.useRealTimers(); api.role = 'owner'; auth.id = 'u1'; });
let rejects: ((e: unknown) => void)[] = [];
const hang2 = () => { calls = []; rejects = []; api.resend.mockImplementation(() => new Promise((res, rej) => { calls.push(res); rejects.push(rej); })); };
/** Resend, let it time out (buttons work again), Resend again: two sends in flight for Marco. */
async function twoInFlight() {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  api.requests.mockResolvedValue([]); api.invites.mockResolvedValue([invite('i1', 'Marco')]); hang2();
  render(tree(newQc(), true));
  fireEvent.click(await heroButton());
  await act(async () => { vi.advanceTimersByTime(SAVE_TIMEOUT_MS + 10); });
  await screen.findByTestId('r4-home-resend-error');
  fireEvent.click(await heroButton());
  expect(calls).toHaveLength(2);
}

describe('resendSuperseded: two timed-out Resends, the older reply first', () => {
  it('older reply first: no sheet with the older link while the newer can still succeed; the newer link shows', async () => {
    await twoInFlight();
    await act(async () => { calls[0]({ token: 'older' }); });
    expect(screen.queryByTestId('class-invite-message')).toBeNull();
    await act(async () => { calls[1]({ token: 'newer' }); });
    expect(await screen.findByText(SENT)).toBeTruthy();
    expect(sheetText()).toContain('/join/class/newer');
    expect(sheetText()).not.toContain('/join/class/older');
  });
  it('older reply held, the newer then fails: the older link (now the live one) shows, and Resend still works', async () => {
    await twoInFlight();
    await act(async () => { calls[0]({ token: 'older' }); });
    expect(screen.queryByTestId('class-invite-message')).toBeNull();
    await act(async () => { rejects[1](new Error('boom')); });
    expect(await screen.findByText(SENT)).toBeTruthy();
    expect(sheetText()).toContain('/join/class/older');
    // The live link is up: no failure line for the send that failed under it.
    await act(async () => { await Promise.resolve(); });
    expect(screen.queryByTestId('r4-home-resend-error')).toBeNull();
    fireEvent.click(screen.getByTestId('class-invite-done'));
    fireEvent.click(await heroButton());
    expect(calls).toHaveLength(3);
    await act(async () => { calls[2]({ token: 'third' }); });
    expect(sheetText()).toContain('/join/class/third');
  });
  it('older reply held, the newer never answers: the person can Resend again, and that reply shows', async () => {
    await twoInFlight();
    await act(async () => { calls[0]({ token: 'older' }); });
    await act(async () => { vi.advanceTimersByTime(SAVE_TIMEOUT_MS + 10); });
    expect(screen.queryByTestId('class-invite-message')).toBeNull();
    fireEvent.click(await heroButton());
    expect(calls).toHaveLength(3);
    await act(async () => { calls[2]({ token: 'third' }); });
    expect(sheetText()).toContain('/join/class/third');
    await act(async () => { calls[1]({ token: 'second' }); });
    expect(sheetText()).toContain('/join/class/third');
  });
  it('newer fails first, then the older reply: the older link shows', async () => {
    await twoInFlight();
    await act(async () => { rejects[1](new Error('boom')); });
    await act(async () => { calls[0]({ token: 'older' }); });
    expect(sheetText()).toContain('/join/class/older');
  });
  it('older reply held, the newer times out and then fails: the older link shows and the time-limit error goes', async () => {
    await twoInFlight();
    await act(async () => { calls[0]({ token: 'older' }); });
    await act(async () => { vi.advanceTimersByTime(SAVE_TIMEOUT_MS + 10); });
    expect(await screen.findByTestId('r4-home-resend-error')).toBeTruthy();
    await act(async () => { rejects[1](new Error('boom')); });
    expect(sheetText()).toContain('/join/class/older');
    expect(screen.queryByTestId('r4-home-resend-error')).toBeNull();
  });
  it('older reply held, the newer refused as closed: no link, the closed words, and the waiting list is re-read', async () => {
    await twoInFlight();
    await act(async () => { calls[0]({ token: 'older' }); });
    const reads = api.invites.mock.calls.length;
    await act(async () => { rejects[1](new Error('permission_denied: invite_closed')); });
    expect((await screen.findByTestId('r4-home-resend-error')).textContent).toContain(CLOSED_COPY);
    expect(screen.queryByTestId('class-invite-message')).toBeNull();
    await waitFor(() => expect(api.invites.mock.calls.length).toBeGreaterThan(reads));
  });
  it('the newer refused as closed first, then the older reply: still no link', async () => {
    await twoInFlight();
    await act(async () => { rejects[1](new Error('permission_denied: invite_closed')); });
    await act(async () => { calls[0]({ token: 'older' }); });
    expect(screen.queryByTestId('class-invite-message')).toBeNull();
    expect(screen.getByTestId('r4-home-resend-error').textContent).toContain(CLOSED_COPY);
  });
  it('the newer times out and is then refused as closed: the closed words replace the time-limit line', async () => {
    await twoInFlight();
    await act(async () => { calls[0]({ token: 'older' }); });
    await act(async () => { vi.advanceTimersByTime(SAVE_TIMEOUT_MS + 10); });
    await act(async () => { rejects[1](new Error('permission_denied: invite_closed')); });
    expect(screen.getByTestId('r4-home-resend-error').textContent).toContain(CLOSED_COPY);
    expect(screen.queryByTestId('class-invite-message')).toBeNull();
  });
  it('the older fails, the newer succeeds: the newer link shows', async () => {
    await twoInFlight();
    await act(async () => { rejects[0](new Error('boom')); });
    expect(screen.queryByTestId('class-invite-message')).toBeNull();
    await act(async () => { calls[1]({ token: 'newer' }); });
    expect(sheetText()).toContain('/join/class/newer');
  });
});
