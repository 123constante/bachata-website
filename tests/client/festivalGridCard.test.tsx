// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { installJsdomPolyfills } from './jsdomPolyfills';

const h = vi.hoisted(() => ({ grid: true }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const real = await orig<typeof import('@/lib/featureFlags')>();
  return {
    ...real,
    flags: new Proxy(real.flags, { get: (t, k) => (k === 'festivalCardGrid' ? h.grid : Reflect.get(t, k)) }),
  };
});
vi.mock('@/hooks/useAuth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useAuth')>()),
  useAuth: () => ({ user: null, isLoading: false, authStatus: 'ready' }),
}));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: async () => ({ data: [], error: null }), auth: {} },
}));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
const LONG = 'The Very Long Named International Bachata Sensual Congress and Festival Weekender 2026';
vi.mock('@/lib/festivalsList', async (orig) => ({
  ...(await orig<typeof import('@/lib/festivalsList')>()),
  fetchPublicFestivalsList: async () => [
    { id: 'f1', name: LONG, city: null, date: '2026-10-16', start_time: null, poster_url: null },
    { id: 'f2', name: 'Posterfest', city: 'Leeds', date: '2026-12-25', start_time: null, poster_url: 'https://x.test/p.jpg' },
  ],
}));

import { FestivalGridCard } from '@/pages/FestivalGridCard';
import FestivalHub from '@/pages/FestivalHub';

const card = (ui: ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>);

const mount = async () => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/festivals']}>
        <FestivalHub />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await screen.findByText(LONG);
  await act(async () => { await new Promise((r) => setTimeout(r, 60)); });
};

beforeEach(() => {
  installJsdomPolyfills();
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-15T12:00:00Z') });
});
afterEach(() => { cleanup(); vi.useRealTimers(); h.grid = true; });

describe('festival poster grid', () => {
  it('flag on: 3-col phone grid, no chips, name never clamped', async () => {
    await mount();
    const grid = screen.getByTestId('festival-grid');
    expect(grid.className).toContain('grid-cols-3');
    expect(screen.getAllByTestId('festival-grid-card')).toHaveLength(2);
    expect(screen.queryByText('Festival')).toBeNull();
    expect(screen.getByText(LONG).className).not.toMatch(/line-clamp|truncate/);
  });
  it('tile when no poster, image when poster; broken image falls back', async () => {
    await mount();
    expect(screen.getAllByTestId('festival-grid-tile')).toHaveLength(1);
    fireEvent.error(screen.getByTestId('festival-grid-poster'));
    expect(screen.getAllByTestId('festival-grid-tile')).toHaveLength(2);
  });
  it('location TBA and countdown text on the page', async () => {
    await mount();
    expect(screen.getByText('Location TBA')).toBeTruthy();
    expect(screen.getByText('Tomorrow')).toBeTruthy();
    expect(screen.getByText('71 days to go')).toBeTruthy();
  });
  it('each card is a real link to its event page', async () => {
    await mount();
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(expect.arrayContaining(['/event/f1', '/event/f2']));
  });
  it('card: no date shows -- / TBA and announce text; links to the event', () => {
    card(<FestivalGridCard name="X" city="Y" posterUrl={null} dateRaw={null} now={new Date()} href="/event/x" />);
    expect(screen.getByText('TBA')).toBeTruthy();
    expect(screen.getByText('--')).toBeTruthy();
    expect(screen.getByText('Date to be announced')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'X' }).getAttribute('href')).toBe('/event/x');
  });
  it('card: the second day of a running festival reads On now', () => {
    card(<FestivalGridCard name="X" city="Y" posterUrl={null} dateRaw="2027-05-01" now={new Date('2027-05-02T11:00:00Z')} href="/event/x" />);
    expect(screen.getByText('On now')).toBeTruthy();
    expect(screen.queryByText('Today')).toBeNull();
  });
  it('a child control is never inside the link', () => {
    card(
      <FestivalGridCard name="X" city="Y" posterUrl={null} dateRaw={null} now={new Date()} href="/event/x">
        <button type="button">inner</button>
      </FestivalGridCard>,
    );
    expect(screen.getByText('inner').closest('a')).toBeNull();
  });
  it('flag off: old card, no grid', async () => {
    h.grid = false;
    await mount();
    expect(screen.queryByTestId('festival-grid')).toBeNull();
    expect(screen.getAllByText('View details & find crew').length).toBe(2);
  });
});
