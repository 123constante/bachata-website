// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { parseRaffleBoard } from '@/lib/raffleBoard';
import { flags } from '@/lib/featureFlags';

const h = vi.hoisted(() => ({ rpc: vi.fn(), board: { data: undefined as unknown, isError: false, isLoading: false, refetch: vi.fn() } }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
vi.mock('@/hooks/useRaffleBoard', () => ({ useRaffleBoard: () => h.board }));
vi.mock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock('@/lib/breadcrumbs', () => ({ buildBreadcrumbs: () => [] }));
vi.mock('@/lib/seo', () => ({ buildSeoForRoute: () => ({}), useSeo: () => {} }));
vi.mock('@/modules/event-page/bento/modals/RaffleEntryDialog', () => ({ RaffleEntryDialog: () => null }));

import { RaffleRedesignA } from '../RaffleRedesignA';

const f = flags as { raffleWinnersOneList: boolean; raffleWinnersWallPage: boolean };
const row = (i: number, o: Record<string, unknown> = {}) => ({
  winId: `w${i}`, firstName: `Name${i}`, avatarUrl: null, profileSlug: null,
  nightTitle: 'Friday Social', nightDate: '2026-11-28', wonAt: `2026-11-28T22:00:${String(i % 60).padStart(2, '0')}Z`, ...o,
});
const rows = (from: number, n: number) => Array.from({ length: n }, (_, i) => row(from + i));
const ok = (winners: unknown[], next: unknown = null) => ({ data: { winners, next }, error: null });
const mount = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter><RaffleRedesignA /></MemoryRouter></QueryClientProvider>);
};
const medals = () => document.querySelectorAll('[data-testid="winners-wall-medals"] .rd-medal');

beforeEach(() => {
  cleanup(); h.rpc.mockReset();
  vi.stubGlobal('IntersectionObserver', undefined);
  window.matchMedia = ((q: string) => ({ matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as typeof window.matchMedia;
  h.board = { ...h.board, data: parseRaffleBoard({ pool_count: 5, winners_this_month: 1, total_winners: 9, nights: [], winners: [{ first_name: 'Maya', last_initial: 'R', night_title: 'Fridays' }] }) };
  f.raffleWinnersOneList = true; f.raffleWinnersWallPage = true;
});
afterEach(() => { vi.unstubAllGlobals(); f.raffleWinnersOneList = false; f.raffleWinnersWallPage = false; });

describe('winners one list', () => {
  it('flag off: top block and old cards stay', async () => {
    f.raffleWinnersOneList = false;
    h.rpc.mockResolvedValue(ok(rows(1, 2)));
    mount();
    expect(screen.getByTestId('raffles-recent-winners')).toBeTruthy();
    expect((await screen.findAllByTestId('winners-wall-card')).length).toBe(2);
    expect(medals()).toHaveLength(0);
  });
  it('flag on: no top block, "Winners" heading, 3 winners = 3 medals, first name only, no date line', async () => {
    h.rpc.mockResolvedValue(ok(rows(1, 3)));
    mount();
    await waitFor(() => expect(medals()).toHaveLength(3));
    expect(screen.queryByTestId('raffles-recent-winners')).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'Winners' })).toBeTruthy();
    expect(screen.queryAllByTestId('winners-wall-card')).toHaveLength(0);
    expect(screen.getByText('Name1')).toBeTruthy();
    expect(document.body.textContent).not.toContain('28 Nov');
    expect(document.body.textContent).toContain('won a free entry');
  });
  it('photo + slug = link; no slug = no link; no photo = trophy disc', async () => {
    h.rpc.mockResolvedValue(ok([
      row(1, { avatarUrl: 'https://x/a.jpg', profileSlug: 'ana' }),
      row(2, { avatarUrl: 'https://x/b.jpg' }),
      row(3, { profileSlug: 'cy' }),
    ]));
    mount();
    await waitFor(() => expect(medals()).toHaveLength(3));
    const links = screen.getAllByTestId('raffles-winner-link');
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('/dancers/ana');
    expect(screen.getAllByTestId('raffles-winner-photo')).toHaveLength(1);
    expect(document.querySelectorAll('.rd-medal__disc:not(.rd-medal__disc--photo)')).toHaveLength(2);
  });
  it('25 winners over 2 pages: sentinel loads page 2', async () => {
    let cb: (e: Array<{ isIntersecting: boolean }>) => void = () => {};
    vi.stubGlobal('IntersectionObserver', class { constructor(c: typeof cb) { cb = c; } observe() {} disconnect() {} });
    h.rpc.mockResolvedValueOnce(ok(rows(1, 20), { beforeAt: 'T', beforeId: 'w20' })).mockResolvedValueOnce(ok(rows(21, 5)));
    mount();
    await waitFor(() => expect(medals()).toHaveLength(20));
    await screen.findByTestId('winners-wall-sentinel');
    cb([{ isIntersecting: true }]);
    await waitFor(() => expect(medals()).toHaveLength(25));
  });
  it('error keeps shown cards and offers Try again', async () => {
    h.rpc.mockResolvedValueOnce(ok(rows(1, 20), { beforeAt: 'T', beforeId: 'w20' })).mockResolvedValueOnce({ data: null, error: { message: 'boom' } });
    mount();
    await waitFor(() => expect(medals()).toHaveLength(20));
    fireEvent.click(await screen.findByTestId('winners-wall-more'));
    expect(await screen.findByText('Try again')).toBeTruthy();
    expect(medals()).toHaveLength(20);
  });
  it('empty shows the empty text', async () => {
    h.rpc.mockResolvedValue(ok([]));
    mount();
    expect(await screen.findByText('No winners yet. Enter and you could be first.')).toBeTruthy();
  });
  it('reveal delay index wraps at 20', async () => {
    h.rpc.mockResolvedValueOnce(ok(rows(1, 20), { beforeAt: 'T', beforeId: 'w20' })).mockResolvedValueOnce(ok(rows(21, 5)));
    mount();
    await waitFor(() => expect(medals()).toHaveLength(20));
    fireEvent.click(await screen.findByTestId('winners-wall-more'));
    await waitFor(() => expect(medals()).toHaveLength(25));
    const lis = document.querySelectorAll<HTMLElement>('[data-testid="winners-wall-medals"] > li');
    expect(lis[19].style.getPropertyValue('--n')).toBe('19');
    expect(lis[20].style.getPropertyValue('--n')).toBe('0');
    expect(lis[24].style.getPropertyValue('--n')).toBe('4');
  });
});
