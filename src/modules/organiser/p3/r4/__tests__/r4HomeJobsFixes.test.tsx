// @vitest-environment jsdom
// home-jobs-fixes (brief 2026-12-22): Resend kept above the Organiser screens, no-reply limit, partial read failure, signed out.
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
import { R4HomeMatch } from '../R4HomeMatch';
import { R4HomeTopBar, R4JobsProvider, R4ResendReady } from '../R4HomeBell';
import { resetR4Resend, useR4JobsShared } from '../useR4Jobs';
import { SAVE_TIMEOUT_MS } from '@/modules/organiser/shared/venueAdd';

const invite = (id: string, name: string) => ({ invite_id: id, display_name: name, class_title: 'Beginners', event_name: 'Bachata Fridays', next_date: '2026-12-26', status: 'open' });
const choice = { loading: false, error: false, noPage: false, retry: () => {}, page: { id: 'p1', role: 'owner' }, rows: [], today: '2026-12-20', eventId: null, event: null, choose: () => {} } as never;
function Hero() { return <R4HomeMatch c={choice} clock="before" last={null} jobs={useR4JobsShared()} />; }
const newQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
/** Home = the provider with top bar and hero; `on` false = left Home (pushed page); the sheet host is R4Shell's, outside the provider. */
const tree = (qc: QueryClient, on: boolean, shell = true): ReactNode => (
  <QueryClientProvider client={qc}><MemoryRouter>{shell && <><R4JobsProvider on={on}>{on && <><R4HomeTopBar /><Hero /></>}</R4JobsProvider><R4ResendReady /></>}</MemoryRouter></QueryClientProvider>
);
const heroButton = () => screen.findByText('Resend', { selector: '[data-testid="r4-home-primary"]' });
const SENT = 'Send this to Marco';
let done!: (v: { token: string }) => void;
let fail!: (e: unknown) => void;
const hang = () => api.resend.mockImplementation(() => new Promise((res, rej) => { done = res; fail = rej; }));
afterEach(() => { cleanup(); resetR4Resend(); vi.clearAllMocks(); vi.useRealTimers(); api.role = 'owner'; auth.id = 'u1'; });

describe('Home Resend survives leaving Home', () => {
  it('Resend, leave Home (pushed page), reply: the sheet still shows with the new link', async () => {
    api.requests.mockResolvedValue([]); api.invites.mockResolvedValue([invite('i1', 'Marco')]); hang();
    const qc = newQc();
    const { rerender } = render(tree(qc, true));
    fireEvent.click(await heroButton());
    rerender(tree(qc, false));
    await act(async () => { done({ token: 'newtok' }); });
    expect(await screen.findByText(SENT)).toBeTruthy();
    expect((screen.getByTestId('class-invite-message') as HTMLTextAreaElement).value).toContain('/join/class/newtok');
  });
  it('Resend, calendar link (whole Organiser shell gone), reply, return: the sheet shows', async () => {
    api.requests.mockResolvedValue([]); api.invites.mockResolvedValue([invite('i1', 'Marco')]); hang();
    const qc = newQc();
    const { rerender } = render(tree(qc, true));
    fireEvent.click(await heroButton());
    rerender(tree(qc, false, false));
    await act(async () => { done({ token: 't2' }); });
    expect(screen.queryByText(SENT)).toBeNull();
    rerender(tree(qc, true));
    expect(await screen.findByText(SENT)).toBeTruthy();
  });
  it('sign out, then another user: no kept link and no kept error', async () => {
    api.requests.mockResolvedValue([]); api.invites.mockResolvedValue([invite('i1', 'Marco')]); hang();
    const qc = newQc();
    const { rerender } = render(tree(qc, true));
    fireEvent.click(await heroButton());
    rerender(tree(qc, false, false));
    await act(async () => { done({ token: 't3' }); });
    auth.id = null; rerender(tree(qc, false, false));
    auth.id = 'u2'; rerender(tree(qc, true));
    await screen.findByTestId('r4-home-primary');
    expect(screen.queryByText(SENT)).toBeNull();
    expect(screen.queryByTestId('r4-home-resend-error')).toBeNull();
  });
});

describe('Home Resend failures', () => {
  it('offline: the no-reply words, buttons enabled again', async () => {
    api.requests.mockResolvedValue([]); api.invites.mockResolvedValue([invite('i1', 'Marco')]); api.resend.mockRejectedValue(new TypeError('Failed to fetch'));
    render(tree(newQc(), true));
    fireEvent.click(await heroButton());
    expect((await screen.findByTestId('r4-home-resend-error')).textContent).toBe('Resend to Marco: No reply. The old link may have stopped working. Tap Resend again.');
    expect((screen.getByTestId('r4-home-primary') as HTMLButtonElement).disabled).toBe(false);
  });
  it('no reply: fails after the time limit; a reply after the limit still shows the sheet', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.requests.mockResolvedValue([]); api.invites.mockResolvedValue([invite('i1', 'Marco')]); hang();
    render(tree(newQc(), true));
    fireEvent.click(await heroButton());
    expect(screen.getByTestId('r4-home-primary').textContent).toBe('Sending\u2026');
    await act(async () => { vi.advanceTimersByTime(SAVE_TIMEOUT_MS + 10); });
    expect((await screen.findByTestId('r4-home-resend-error')).textContent).toContain('No reply.');
    expect((screen.getByTestId('r4-home-primary') as HTMLButtonElement).disabled).toBe(false);
    await act(async () => { done({ token: 'late' }); });
    expect(await screen.findByText(SENT)).toBeTruthy();
    expect(screen.queryByTestId('r4-home-resend-error')).toBeNull();
  });
  it('signed out (42501 permission denied for function): the sign-in-ended words', async () => {
    api.requests.mockResolvedValue([]); api.invites.mockResolvedValue([invite('i1', 'Marco')]);
    api.resend.mockRejectedValue(Object.assign(new Error('permission denied for function organiser_class_invite_resend_v1'), { code: '42501' }));
    render(tree(newQc(), true));
    fireEvent.click(await heroButton());
    expect((await screen.findByTestId('r4-home-resend-error')).textContent).toBe('Resend to Marco: Your sign-in ended. Sign in again.');
  });
  it('a bell row (not the hero) fails with the bell closed: the error, naming the teacher, shows in the hero', async () => {
    api.requests.mockResolvedValue([]); api.invites.mockResolvedValue([invite('i1', 'Marco'), invite('i2', 'Ana')]); api.resend.mockRejectedValue(new Error('boom'));
    render(tree(newQc(), true));
    await heroButton();
    fireEvent.click(screen.getByTestId('r4-bell'));
    fireEvent.click(screen.getAllByTestId('r4-bell-go')[1]);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByTestId('r4-bell-panel')).toBeNull();
    expect((await screen.findByTestId('r4-home-resend-error')).textContent).toBe('Resend to Ana: Couldn\u2019t make the link. Try again.');
  });
  it('invite closed: the closed words, the list is read again, the row is gone, the words stay', async () => {
    api.requests.mockResolvedValue([]); api.invites.mockResolvedValueOnce([invite('i1', 'Marco')]).mockResolvedValue([]);
    api.resend.mockRejectedValue(Object.assign(new Error('permission_denied: invite_closed'), { code: 'P0001' }));
    render(tree(newQc(), true));
    fireEvent.click(await heroButton());
    expect((await screen.findByTestId('r4-home-resend-error')).textContent).toBe('Resend to Marco: This invite is closed. They may have joined already.');
    await waitFor(() => expect(screen.queryByText('Resend', { selector: '[data-testid="r4-home-primary"]' })).toBeNull());
    expect(screen.getByTestId('r4-home-resend-error')).toBeTruthy();
    expect(screen.queryByText(/Try again/)).toBeNull();
    fireEvent.click(screen.getByTestId('r4-bell'));
    expect(screen.getByTestId('r4-bell-resend-error').textContent).toContain('This invite is closed.');
  });
});

describe('Home jobs reads', () => {
  it('one read fails: the rows that loaded stay, "!" on the bell, the hero line with Try again', async () => {
    api.requests.mockRejectedValue(new Error('boom')); api.invites.mockResolvedValue([invite('i1', 'Marco')]);
    render(tree(newQc(), true));
    expect((await screen.findByTestId('r4-home-jobs-error')).textContent).toBe('Could not load some jobs. Try again');
    await heroButton();
    expect(screen.getByTestId('r4-bell-pip').textContent).toBe('!');
    fireEvent.click(screen.getByTestId('r4-bell'));
    expect(screen.getAllByTestId('r4-bell-row')).toHaveLength(1);
    expect(screen.getByTestId('r4-bell-error').textContent).toContain('Could not load some jobs.');
    fireEvent.click(screen.getByTestId('r4-home-jobs-retry'));
    await waitFor(() => expect(api.requests.mock.calls.length).toBeGreaterThan(1));
  });
  it('invites still loading: the bell says Loading, never the empty line', async () => {
    api.requests.mockResolvedValue([]); api.invites.mockImplementation(() => new Promise(() => {}));
    render(tree(newQc(), true));
    await waitFor(() => expect(api.requests).toHaveBeenCalled());
    await act(async () => { await Promise.resolve(); });
    fireEvent.click(screen.getByTestId('r4-bell'));
    expect(screen.getByTestId('r4-bell-empty').textContent).toBe('Loading\u2026');
    expect(screen.queryByText('Nothing waiting for you.')).toBeNull();
  });
});
