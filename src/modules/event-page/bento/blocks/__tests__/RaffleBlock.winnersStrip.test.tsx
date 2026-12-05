// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { parseRaffleBoard } from '@/lib/raffleBoard';
import { BOARD_SHAPES, EVENT_ID } from '@/lib/__tests__/raffleBoardFixtures';

const h = vi.hoisted(() => ({
  flag: { raffleV2: true, raffleTileSheet: false, rafflesPage: false, raffleWinnersWall: false, raffleWinnersStrip: true } as Record<string, boolean>,
  board: { data: undefined as unknown, isError: false, isLoading: false, refetch: vi.fn() },
  rpc: vi.fn(),
}));

vi.mock('@/lib/featureFlags', () => ({ flags: h.flag }));
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => h.rpc(...a) }));
vi.mock('@/hooks/useRaffleBoard', () => ({ useRaffleBoard: () => h.board }));
vi.mock('@/hooks/useEventRaffleConfig', () => ({
  useEventRaffleConfig: () => ({ config: null, loading: false, refresh: vi.fn() }),
}));
vi.mock('@/modules/event-page/bento/modals/RaffleEntryDialog', () => ({ RaffleEntryDialog: () => null }));
vi.mock('@/modules/event-page/bento/BentoGrid', () => ({ BLOCK_COLORS: { raffle: 'x' }, BLOCK_TITLES: { raffle: 'Raffle' } }));
vi.mock('@/modules/event-page/bento/BentoTile', () => ({
  BentoTile: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
}));

import { RaffleBlock } from '../RaffleBlock';

const names = ['Ana', 'Ben', 'Cy', 'Di', 'Eli', 'Flo', 'Gus', 'Hal'];
const rows = (n: number, slugFor: (i: number) => string | null = () => null) =>
  names.slice(0, n).map((f, i) => ({ winId: `w${i}`, firstName: f, avatarUrl: null, profileSlug: slugFor(i), nightTitle: 'Night', nightDate: '2026-11-28', wonAt: null }));
const respond = (winners: unknown[]) => h.rpc.mockResolvedValue({ data: { winners, next: null }, error: null });

const mount = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter><RaffleBlock eventId={EVENT_ID} /></MemoryRouter>
    </QueryClientProvider>,
  );
const join = () => window.localStorage.setItem('bcal_raffle_pool_joined', '1');

beforeEach(() => {
  cleanup();
  window.sessionStorage.clear();
  window.localStorage.clear();
  h.rpc.mockReset();
  h.flag.raffleWinnersStrip = true;
  h.flag.raffleWinnersWall = false;
  const s = BOARD_SHAPES.find((x) => x.json !== null)!;
  const json = { ...(s.json as Record<string, unknown>), winners: names.map((n) => ({ first_name: n, night_title: 'N' })) };
  h.board = { ...h.board, data: parseRaffleBoard(json), isError: false, isLoading: false };
});

describe('RaffleBlock winners strip', () => {
  it('flag off: no strip, no RPC', async () => {
    h.flag.raffleWinnersStrip = false;
    respond(rows(3));
    mount();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId('raffle-winners-strip')).toBeNull();
    expect(h.rpc).not.toHaveBeenCalled();
  });
  it('0 winners: hidden', async () => {
    respond([]);
    mount();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId('raffle-winners-strip')).toBeNull();
  });
  it('error: hidden, no error text', async () => {
    h.rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
    const { container } = mount();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId('raffle-winners-strip')).toBeNull();
    expect(container.textContent).not.toMatch(/boom|error|couldn/i);
  });
  it('3 winners: 3 chips and See all winners to /raffles', async () => {
    respond(rows(3));
    mount();
    expect(await screen.findAllByTestId('raffle-strip-chip')).toHaveLength(3);
    expect(screen.getByText('Recent winners')).toBeTruthy();
    expect(screen.getByTestId('raffle-strip-see-all').getAttribute('href')).toBe('/raffles');
    expect(h.rpc.mock.calls[0][1].p_limit).toBe(6);
  });
  it('8 winners returned: 6 shown', async () => {
    respond(rows(8));
    mount();
    expect(await screen.findAllByTestId('raffle-strip-chip')).toHaveLength(6);
  });
  it('joined and not joined both show it', async () => {
    respond(rows(2));
    mount();
    expect(await screen.findAllByTestId('raffle-strip-chip')).toHaveLength(2);
    cleanup();
    join();
    mount();
    expect(await screen.findAllByTestId('raffle-strip-chip')).toHaveLength(2);
  });
  it('slug = link to /dancers/slug; none = not a link', async () => {
    respond(rows(2, (i) => (i === 0 ? 'ana-x' : null)));
    mount();
    const chips = await screen.findAllByTestId('raffle-strip-chip');
    expect(chips[0].tagName).toBe('A');
    expect(chips[0].getAttribute('href')).toBe('/dancers/ana-x');
    expect(chips[1].tagName).toBe('SPAN');
  });
  it('old wall not shown alongside, but is the fallback with 0 winners', async () => {
    h.flag.raffleWinnersWall = true;
    join();
    respond(rows(2));
    mount();
    await screen.findAllByTestId('raffle-strip-chip');
    expect(screen.queryByTestId('raffle-winners-wall')).toBeNull();
    cleanup();
    respond([]);
    mount();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId('raffle-winners-wall')).not.toBeNull();
  });
});
