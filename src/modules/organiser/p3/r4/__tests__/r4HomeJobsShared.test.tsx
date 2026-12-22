// @vitest-environment jsdom
// home-simple A2 (review BLOCK on PR 3506): ONE useR4Jobs call shared by the hero and the bell. Real wiring:
// R4JobsProvider + R4HomeTopBar + R4HomeMatch, the real InviteReadySheet (not mocked to null).
// No events on the page (rows []): the hero is the first job, else Welcome.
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
import { ORGANISER_HOME_KEY } from '@/modules/organiser/shared/selfServeApi';
import { R4HomeMatch } from '../R4HomeMatch';
import { R4HomeTopBar, R4JobsProvider, R4ResendReady, r4HomeBellOn } from '../R4HomeBell';
import { R4JobsCtx, R4_NO_JOBS, resetR4Resend, useR4JobsShared } from '../useR4Jobs';
import { useContext } from 'react';

const invite = (id: string, name: string) => ({ invite_id: id, display_name: name, class_title: 'Beginners', event_name: 'Bachata Fridays', next_date: '2026-12-26', status: 'pending' });
const choice = { loading: false, error: false, noPage: false, retry: () => {}, page: { id: 'p1', role: 'owner' }, rows: [], today: '2026-12-20', eventId: null, event: null, choose: () => {} } as never;
function Hero() { return <R4HomeMatch c={choice} clock="before" last={null} jobs={useR4JobsShared()} />; }
const home = (qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })) => {
  render(<QueryClientProvider client={qc}><MemoryRouter><R4JobsProvider on><R4HomeTopBar /><Hero /></R4JobsProvider><R4ResendReady /></MemoryRouter></QueryClientProvider>);
  return qc;
};
const heroButton = () => screen.findByText('Resend', { selector: '[data-testid="r4-home-primary"]' });
afterEach(() => { cleanup(); resetR4Resend(); vi.clearAllMocks(); api.role = 'owner'; f.switchPillV2 = f.switchSheetV2 = f.dashboardSwitchR4 = true; });

describe('one shared jobs list (A2)', () => {
  it('Resend in the hero succeeds: the real InviteReadySheet opens', async () => {
    api.requests.mockResolvedValue([]); api.invites.mockResolvedValue([invite('i1', 'Marco Polo')]); api.resend.mockResolvedValue({ token: 't1' });
    home();
    fireEvent.click(await heroButton());
    expect(await screen.findByText('Send this to Marco')).toBeTruthy();
    expect(api.resend).toHaveBeenCalledTimes(1);
  });
  it('Resend in the hero fails: the error line shows in the hero, no sheet', async () => {
    api.requests.mockResolvedValue([]); api.invites.mockResolvedValue([invite('i1', 'Marco')]); api.resend.mockRejectedValue(new Error('boom'));
    home();
    fireEvent.click(await heroButton());
    expect((await screen.findByTestId('r4-home-resend-error')).textContent).toBe('Resend to Marco: Couldn\u2019t make the link. Try again.');
    expect(screen.queryByText('Send this to Marco')).toBeNull();
  });
  it('double tap across hero and bell = one send; both show the one busy state', async () => {
    let done!: (v: { token: string }) => void;
    api.requests.mockResolvedValue([]); api.invites.mockResolvedValue([invite('i1', 'Marco'), invite('i2', 'Ana')]);
    api.resend.mockImplementation(() => new Promise((r) => { done = r; }));
    home();
    const hb = await heroButton();
    fireEvent.click(hb);
    fireEvent.click(hb);
    await waitFor(() => expect(screen.getByTestId('r4-home-primary').textContent).toBe('Sending\u2026'));
    fireEvent.click(screen.getByTestId('r4-bell'));
    const rows = screen.getAllByTestId('r4-bell-go') as HTMLButtonElement[];
    expect(rows[0].textContent).toBe('Sending\u2026');
    expect(rows.every((b) => b.disabled)).toBe(true);
    rows.forEach((b) => fireEvent.click(b));
    expect(api.resend).toHaveBeenCalledTimes(1);
    await act(async () => { done({ token: 't' }); });
    expect(await screen.findByText('Send this to Marco')).toBeTruthy();
  });
  it('"N more jobs" opens the bell (bell drawn)', async () => {
    api.requests.mockResolvedValue([]); api.invites.mockResolvedValue([invite('i1', 'Marco'), invite('i2', 'Ana')]);
    home();
    fireEvent.click(await screen.findByTestId('r4-home-more-jobs'));
    expect(screen.getByTestId('r4-bell-panel')).toBeTruthy();
  });
  it('a viewer opens Home: no join-request read, no error line in hero or bell', async () => {
    api.role = 'viewer'; api.requests.mockRejectedValue(new Error('not_authorised')); api.invites.mockResolvedValue([]);
    home();
    await waitFor(() => expect(api.invites).toHaveBeenCalled());
    expect(api.requests).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('r4-bell'));
    expect(screen.queryByTestId('r4-bell-error')).toBeNull();
    expect(screen.queryByTestId('r4-home-error')).toBeNull();
    expect((await screen.findByText('Nothing waiting for you.')).dataset.testid).toBe('r4-bell-empty');
  });
  it('an owner still gets join requests as jobs', async () => {
    api.requests.mockResolvedValue([{ requestId: 'r1', requesterEmail: 'a@example.invalid' }]); api.invites.mockResolvedValue([]);
    home();
    expect(await screen.findByText('a@example.invalid asked to join')).toBeTruthy();
  });
  it('mounting Home also invalidates the Home data key (place / dates / photo jobs fresh)', async () => {
    api.requests.mockResolvedValue([]); api.invites.mockResolvedValue([]);
    const qc = new QueryClient();
    const spy = vi.spyOn(qc, 'invalidateQueries');
    home(qc);
    await waitFor(() => expect(spy).toHaveBeenCalledWith({ queryKey: ORGANISER_HOME_KEY }, { cancelRefetch: false }));
  });
});

describe('flags partly off: no Design 2 bell (A2)', () => {
  it('r4HomeBellOn needs all three Switch-pill flags', () => {
    expect(r4HomeBellOn()).toBe(true);
    for (const k of ['switchPillV2', 'switchSheetV2', 'dashboardSwitchR4'] as const) { f[k] = false; expect(r4HomeBellOn()).toBe(false); f[k] = true; }
  });
  it('provider off = no context (R4Home then passes the old inline list) and no reads', () => {
    let seen: unknown = 'unset';
    const Probe = () => { seen = useContext(R4JobsCtx); return null; };
    render(<QueryClientProvider client={new QueryClient()}><R4JobsProvider on={false}><Probe /></R4JobsProvider></QueryClientProvider>);
    expect(seen).toBeNull();
    expect(api.invites).not.toHaveBeenCalled();
  });
  it('with the old inline list: it is drawn and there is no "N more jobs" button (no dead button)', () => {
    const jobs = { ...R4_NO_JOBS, page: [1, 2, 3].map((i) => ({ key: `k${i}`, title: `Job ${i}`, detail: 'd', action: 'Add photo', go: 'photo' as const, id: `x${i}` })), count: 3 };
    const wrap = (waiting: ReactNode) => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><R4HomeMatch c={choice} clock="before" last={null} jobs={jobs} waiting={waiting} /></MemoryRouter></QueryClientProvider>);
    wrap(<p data-testid="old-waiting">old list</p>);
    expect(screen.getByTestId('old-waiting')).toBeTruthy();
    expect(screen.queryByTestId('r4-home-more-jobs')).toBeNull();
    cleanup();
    wrap(null);
    expect(screen.getByTestId('r4-home-more-jobs')).toBeTruthy();
    expect(screen.queryByTestId('old-waiting')).toBeNull();
  });
});
