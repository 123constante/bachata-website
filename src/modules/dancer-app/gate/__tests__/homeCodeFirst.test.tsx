// @vitest-environment jsdom
/**
 * No dark flash between the loading screen and the home: the home's code is fetched first,
 * and a fetched component draws at once, with no Suspense fallback.
 */
import { Suspense } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const code = vi.hoisted(() => ({ preload: vi.fn<() => Promise<unknown>>(), organisers: [] as unknown[] }));
vi.mock('@/lib/featureFlags', async (importOriginal) => {
  const { flags } = await importOriginal<typeof import('@/lib/featureFlags')>();
  return { flags: { ...flags, organiserP3: true } };
});

vi.mock('@/hooks/useAuth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useAuth')>()),
  useAuth: () => ({ user: { id: 'u1' } }),
}));
vi.mock('@/modules/organiser/shared/selfServeApi', () => ({
  organiserHomeQueryKey: (id?: string) => ['organiser-home', id],
  myAccessRequestsQueryKey: (id?: string) => ['my-access-requests', id],
  fetchOrganiserHome: () => Promise.resolve({ organisers: code.organisers }),
  fetchMyAccessRequests: () => Promise.resolve([]),
}));
vi.mock('@/lib/homeChunks', () => {
  const part = () => Object.assign(() => null, { preload: () => code.preload() });
  return { DancerApp: part(), OrganiserArea: part(), OrganiserP3Area: part(), R4Shell: part(), R4Home: part() };
});

import { ProfileGateContext } from '@/hooks/useAuth';
import { preloadableLazy } from '@/lib/lazyWithRetry';
import AllowedRedirect from '../AllowedRedirect';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
  code.organisers = [];
});

const open = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ProfileGateContext.Provider value={{ status: 'complete', missing: [] } as never}>
        <MemoryRouter initialEntries={['/account']}>
          <Routes>
            <Route path="/account" element={<AllowedRedirect area={{ status: 'ready', allowed: true } as never}><p>account</p></AllowedRedirect>} />
            <Route path="/app/home" element={<p>the home</p>} />
          </Routes>
        </MemoryRouter>
      </ProfileGateContext.Provider>
    </QueryClientProvider>,
  );
const settle = () => act(() => new Promise((r) => setTimeout(r, 50)));

describe('preloadableLazy', () => {
  it('once fetched, draws at once with no Suspense fallback', async () => {
    const fallback = vi.fn(() => <p>fallback</p>);
    const Fallback = () => fallback();
    const Screen = preloadableLazy(() => Promise.resolve({ default: ({ word }: { word: string }) => <p>{word}</p> }));
    await Screen.preload();
    render(<Suspense fallback={<Fallback />}><Screen word="drawn" /></Suspense>);
    expect(screen.getByText('drawn')).toBeTruthy();
    expect(fallback).not.toHaveBeenCalled();
  });

  it('a failed fetch is asked again', async () => {
    const factory = vi.fn<() => Promise<{ default: () => null }>>().mockRejectedValueOnce(new Error('down')).mockResolvedValue({ default: () => null });
    const Screen = preloadableLazy(factory);
    await expect(Screen.preload()).rejects.toThrow('down');
    await Screen.preload();
    expect(factory).toHaveBeenCalledTimes(2);
  });
});

describe('AllowedRedirect: the home code first', () => {
  it('does not go on until the home code has arrived', async () => {
    let arrive = () => {};
    code.preload.mockImplementation(() => new Promise<void>((ok) => { arrive = ok; }));
    open();
    await settle();
    expect(screen.queryByText('the home')).toBeNull();
    expect(screen.getByTestId('profile-loading')).toBeTruthy();
    await act(async () => arrive());
    expect(screen.getByText('the home')).toBeTruthy();
  });

  it('does not mount the page that sends an organiser on until the organiser code has arrived', async () => {
    code.organisers = [{}];
    const arrive: (() => void)[] = [];
    code.preload.mockImplementation(() => new Promise<void>((ok) => { arrive.push(ok); }));
    open();
    await settle();
    expect(screen.queryByText('account')).toBeNull();
    await act(async () => arrive.forEach((ok) => ok()));
    expect(screen.getByText('account')).toBeTruthy();
  });

  it('still goes on when the fetch fails', async () => {
    code.preload.mockImplementation(() => Promise.reject(new Error('no signal')));
    open();
    expect(await screen.findByText('the home')).toBeTruthy();
  });

  it('a fetch that hangs shows Try again after 15 seconds, which reloads', async () => {
    vi.useFakeTimers();
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    code.preload.mockImplementation(() => new Promise<void>(() => {}));
    open();
    await act(() => vi.advanceTimersByTimeAsync(16_000));
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(reload).toHaveBeenCalled();
  });
});
