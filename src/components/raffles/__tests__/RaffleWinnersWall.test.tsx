// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));

import { RaffleWinnersWall } from '../RaffleWinnersWall';
import { parseWinnersWallPage, wallDayLabel, wallTint, wallLetter } from '@/lib/raffleWinnersWall';

const row = (i: number, o: Record<string, unknown> = {}) => ({
  winId: `w${i}`, firstName: `Name${i}`, avatarUrl: null, profileSlug: null,
  nightTitle: 'Friday Social', nightDate: '2026-11-28', wonAt: `2026-11-28T22:00:${String(i % 60).padStart(2, '0')}Z`, ...o,
});
const rows = (from: number, n: number) => Array.from({ length: n }, (_, i) => row(from + i));
const ok = (winners: unknown[], next: unknown = null) => ({ data: { winners, next }, error: null });

const mount = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter><RaffleWinnersWall /></MemoryRouter></QueryClientProvider>);
};
const cards = () => screen.queryAllByTestId('winners-wall-card');

beforeEach(() => { cleanup(); h.rpc.mockReset(); vi.stubGlobal('IntersectionObserver', undefined); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('RaffleWinnersWall states', () => {
  it('empty: says what to do', async () => {
    h.rpc.mockResolvedValue(ok([]));
    mount();
    expect(await screen.findByText('No winners yet. Enter and you could be first.')).toBeTruthy();
    expect(cards()).toHaveLength(0);
  });
  it('loading: 4 skeletons', () => {
    h.rpc.mockReturnValue(new Promise(() => {}));
    mount();
    expect(screen.getByTestId('winners-wall-loading').children).toHaveLength(4);
  });
  it('one winner: text, no surname fields', async () => {
    h.rpc.mockResolvedValue(ok([row(1)]));
    mount();
    expect(await screen.findByText('Name1')).toBeTruthy();
    expect(screen.getByText('Won a free night')).toBeTruthy();
    expect(screen.getByText('Friday Social · Sat 28 Nov')).toBeTruthy();
  });
  it('20 with next: Show more appends page 2, dedupes winId, passes the cursor', async () => {
    h.rpc.mockResolvedValueOnce(ok(rows(1, 20), { beforeAt: 'T', beforeId: 'w20' }));
    h.rpc.mockResolvedValueOnce(ok([row(20), ...rows(21, 3)]));
    mount();
    await waitFor(() => expect(cards()).toHaveLength(20));
    fireEvent.click(screen.getByTestId('winners-wall-more'));
    await waitFor(() => expect(cards()).toHaveLength(23));
    expect(h.rpc).toHaveBeenLastCalledWith('raffle_winners_wall_v1', { p_limit: 20, p_before_at: 'T', p_before_id: 'w20' });
    expect(screen.queryByTestId('winners-wall-more')).toBeNull();
  });
  it('first-page error: error box and retry works', async () => {
    h.rpc.mockResolvedValueOnce({ data: null, error: { message: 'x' } });
    h.rpc.mockResolvedValueOnce(ok([row(1)]));
    mount();
    expect(await screen.findByText('Couldn’t load winners.')).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    expect(await screen.findByText('Name1')).toBeTruthy();
  });
  it('second-page error keeps the loaded cards', async () => {
    h.rpc.mockResolvedValueOnce(ok(rows(1, 20), { beforeAt: 'T', beforeId: 'w20' }));
    h.rpc.mockResolvedValueOnce({ data: null, error: { message: 'x' } });
    mount();
    await waitFor(() => expect(cards()).toHaveLength(20));
    fireEvent.click(screen.getByTestId('winners-wall-more'));
    expect(await screen.findByTestId('winners-wall-error')).toBeTruthy();
    expect(cards()).toHaveLength(20);
  });
  it('observer present: sentinel instead of button', async () => {
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
    h.rpc.mockResolvedValue(ok(rows(1, 20), { beforeAt: 'T', beforeId: 'w20' }));
    mount();
    expect(await screen.findByTestId('winners-wall-sentinel')).toBeTruthy();
    expect(screen.queryByTestId('winners-wall-more')).toBeNull();
  });
});

describe('RaffleWinnersWall card', () => {
  it('photo vs letter, onError falls back', async () => {
    h.rpc.mockResolvedValue(ok([row(1, { avatarUrl: 'https://x/a.jpg' }), row(2)]));
    mount();
    const img = await screen.findByTestId('winners-wall-photo');
    expect(img.getAttribute('alt')).toBe('');
    expect(screen.getAllByTestId('winners-wall-letter')).toHaveLength(1);
    fireEvent.error(img);
    expect(screen.queryByTestId('winners-wall-photo')).toBeNull();
    expect(screen.getAllByTestId('winners-wall-letter')).toHaveLength(2);
  });
  it('slug = link to profile, no slug = not a link', async () => {
    h.rpc.mockResolvedValue(ok([row(1, { profileSlug: 'maya' }), row(2)]));
    mount();
    await waitFor(() => expect(cards()).toHaveLength(2));
    expect(cards()[0].tagName).toBe('A');
    expect(cards()[0].getAttribute('href')).toBe('/dancers/maya');
    expect(cards()[1].tagName).toBe('DIV');
  });
});

describe('helpers', () => {
  it('tint is stable per name; letter uppercased', () => {
    expect(wallTint('Maya')).toBe(wallTint('maya'));
    expect(wallLetter('élan')).toBe('É');
  });
  it('day label', () => { expect(wallDayLabel('2026-11-28')).toBe('Sat 28 Nov'); expect(wallDayLabel('nope')).toBe(''); });
  it.each([
    ['null', null], ['string', 'x'], ['no winners', {}], ['winners not array', { winners: 3 }],
  ])('parser total on %s', (_n, raw) => { expect(parseWinnersWallPage(raw)).toEqual({ winners: [], next: null }); });
  it('parser drops bad rows, keeps good, bad cursor = null', () => {
    const p = parseWinnersWallPage({
      winners: [row(1), null, row(2, { firstName: '' }), row(3, { nightDate: '2026-13-40' }), row(4, { nightTitle: 5 }), row(1), { ...row(5), winId: undefined }],
      next: { beforeAt: 'T' },
    });
    expect(p.winners.map((w) => w.winId)).toEqual(['w1']);
    expect(p.next).toBeNull();
  });
});

describe('flag off', () => {
  it('RaffleRedesignA mounts no wall and never calls the RPC', async () => {
    vi.resetModules();
    vi.doMock('@/lib/featureFlags', async (orig) => {
      const m = await orig<typeof import('@/lib/featureFlags')>();
      return { ...m, flags: { ...m.flags, raffleWinnersWallPage: false } };
    });
    vi.doMock('@/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
    vi.doMock('@/hooks/useRaffleBoard', () => ({ useRaffleBoard: () => ({ data: undefined, isError: false, isLoading: false, refetch: vi.fn() }) }));
    vi.doMock('@/components/layout/GlobalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
    vi.doMock('@/lib/breadcrumbs', () => ({ buildBreadcrumbs: () => [] }));
    vi.doMock('@/lib/seo', () => ({ buildSeoForRoute: () => ({}), useSeo: () => {} }));
    vi.doMock('@/modules/event-page/bento/modals/RaffleEntryDialog', () => ({ RaffleEntryDialog: () => null }));
    const { RaffleRedesignA } = await import('../RaffleRedesignA');
    render(<MemoryRouter><RaffleRedesignA /></MemoryRouter>);
    expect(screen.queryByTestId('raffles-winners-wall')).toBeNull();
    expect(h.rpc).not.toHaveBeenCalled();
  });
});
