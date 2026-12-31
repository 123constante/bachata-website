// @vitest-environment jsdom
/** The ways to /teach: the home popup, the box on a teacher page and the flag that hides them all. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => ({ on: true, auth: { user: null as null | { id: string }, authStatus: 'ready' }, rpc: vi.fn() }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return { ...real, flags: new Proxy(real.flags, { get: (t, k) => (k === 'teacherWayIn' ? h.on : t[k as keyof typeof t]) }) };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => h.auth }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));
vi.mock('@/lib/trackAuthStep', () => ({ trackAuthStep: vi.fn() }));
vi.mock('@/contexts/CityContext', () => ({ useCity: () => ({ citySlug: 'london-gb' }) }));
vi.mock('@/hooks/useCalendarEventsRpc', () => ({ useCalendarEvents: () => ({ data: [] }) }));
vi.mock('@/hooks/useMapEvents', () => ({ useMapEvents: () => ({ data: [], isLoading: false, refetch: vi.fn() }) }));
vi.mock('@/hooks/useUpcomingFestivalsGlobal', () => ({ useUpcomingFestivalsGlobal: () => ({ data: [] }) }));
vi.mock('@/modules/home-map/useMapList', () => ({ useMapList: () => ({ setTab: vi.fn() }) }));
vi.mock('@/modules/home-map/HomeMapShell', () => ({ default: () => <p>the home page</p> }));
vi.mock('@/components/HomeAnnounceBanner', () => ({ default: () => null }));
vi.mock('@/components/JoinAsk', () => ({ default: () => <p>the join card</p> }));
vi.mock('@/lib/seo', async (orig) => ({ ...(await orig<object>()), useSeo: vi.fn() }));

import { trackAuthStep } from '@/lib/trackAuthStep';
import { PageClaimBox } from '../PageClaimBox';

const At = () => { const l = useLocation(); return <output data-testid="at">{l.pathname + l.search}</output>; };
const at = () => screen.getByTestId('at').textContent;
const wrap = (node: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } })}><MemoryRouter>{node}<At /></MemoryRouter></QueryClientProvider>);

beforeEach(() => { h.on = true; h.auth = { user: null, authStatus: 'ready' }; localStorage.clear(); h.rpc.mockReset(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); });

describe('the box on a teacher page', () => {
  const state = (data: unknown, error: unknown = null) => h.rpc.mockResolvedValue({ data, error });
  it('free: Is this you? opens /teach at that person', async () => {
    state('free');
    wrap(<PageClaimBox profileId="p1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Is this you?' }));
    expect(at()).toBe('/teach?step=you&id=p1');
  });
  it('mine: This is your page, and Edit opens the teacher editor', async () => {
    state('mine');
    wrap(<PageClaimBox profileId="p1" />);
    await screen.findByText('This is your page');
    fireEvent.click(screen.getByRole('button', { name: 'Edit my page' }));
    expect(at()).toBe('/account/t/details');
  });
  it.each([['taken', 'taken', null], ['unavailable', 'unavailable', null], ['an unknown word', 'x', null], ['an error', null, { message: 'down' }]])('%s: no box', async (_n, data, error) => {
    state(data, error);
    wrap(<PageClaimBox profileId="p1" />);
    await waitFor(() => expect(h.rpc).toHaveBeenCalled());
    await act(() => new Promise((r) => setTimeout(r, 30)));
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('flag off: no box and no call', async () => {
    h.on = false; state('free');
    wrap(<PageClaimBox profileId="p1" />);
    await act(() => new Promise((r) => setTimeout(r, 30)));
    expect(h.rpc).not.toHaveBeenCalled();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('the home popup', () => {
  /** A fresh page load: the module remembers "shown" for browsers that block storage. */
  const home = async () => {
    vi.resetModules();
    const { default: Index } = await import('@/pages/Index');
    await import('../HomeJoinPopup');
    vi.useFakeTimers();
    return wrap(<Index />);
  };
  const wait = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };
  const popup = () => screen.queryByTestId('join-popup');

  it.each([[3, false], [4, true]])('shown %i days ago: opens again %s', async (days, opens) => {
    localStorage.setItem('home-join-popup-shown', String(Date.now() - days * 24 * 60 * 60 * 1000));
    await home();
    await wait(5200);
    expect(popup() !== null).toBe(opens);
  });
  it('stays away while the city picker is open', async () => {
    vi.resetModules();
    const { default: Index } = await import('@/pages/Index');
    vi.useFakeTimers();
    render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[{ pathname: '/', state: { cityPicker: true } }]}><Index /></MemoryRouter></QueryClientProvider>);
    await wait(6000);
    expect(popup()).toBeNull();
    expect(localStorage.getItem('home-join-popup-shown')).toBeNull();
  });
  it('opens after 5 seconds, not again on the next load; Escape closes it', async () => {
    const first = await home();
    await wait(4900);
    expect(popup()).toBeNull();
    await wait(300);
    expect(popup()).not.toBeNull();
    expect(screen.queryByText('the join card')).toBeNull();
    expect(trackAuthStep).toHaveBeenCalledWith({ step: 'join_home', outcome: 'shown' });
    expect(popup()!.parentElement!.parentElement!.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(popup()).toBeNull();
    first.unmount(); vi.useRealTimers();
    await home();
    await wait(9000);
    expect(popup()).toBeNull();
  });
  it('Join free goes where the join card goes; I teach goes to /teach', async () => {
    const first = await home();
    await wait(5200);
    fireEvent.click(screen.getByRole('button', { name: 'Join free' }));
    expect(at()).toMatch(/^\/auth\?mode=signup&userType=dancer&returnTo=%2F&/);
    first.unmount(); vi.useRealTimers(); localStorage.clear();
    await home();
    await wait(5200);
    fireEvent.click(screen.getByRole('button', { name: 'I teach: get my page' }));
    expect(at()).toBe('/teach');
  });
  it('blocked storage: still once on this page load', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    await home();
    await wait(5200);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await wait(9000);
    expect(popup()).toBeNull();
  });
  it.each([
    ['signed in', true, { user: { id: 'u' }, authStatus: 'ready' }],
    ['sign-in not known', true, { user: null, authStatus: 'resolving' }],
    ['flag off', false, { user: null, authStatus: 'ready' }],
  ])('never: %s', async (_n, on, auth) => {
    h.on = on; h.auth = auth;
    await home();
    await wait(9000);
    expect(screen.getByText('the home page')).toBeTruthy();
    expect(screen.queryByText('the join card') === null).toBe(on);
    expect(popup()).toBeNull();
  });
});
