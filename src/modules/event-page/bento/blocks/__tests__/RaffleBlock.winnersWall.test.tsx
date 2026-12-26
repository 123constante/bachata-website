// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { parseRaffleBoard, recentWinnersForWall } from '@/lib/raffleBoard';
import { BOARD_SHAPES, EVENT_ID, openBox } from '@/lib/__tests__/raffleBoardFixtures';

const h = vi.hoisted(() => ({
  flag: { raffleV2: true, rafflesPage: false } as Record<string, boolean>,
  board: { data: undefined as unknown, isError: false, isLoading: false, refetch: vi.fn() },
}));

vi.mock('@/lib/featureFlags', () => ({ flags: h.flag }));
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
vi.mock('@/hooks/useRaffleBoard', () => ({ useRaffleBoard: () => h.board }));
// The always-on winners strip (its own tests: RaffleBlock.winnersStrip.test) needs no RPC here.
vi.mock('@/lib/raffleWinnersWall', () => ({ useWinnersStrip: () => ({ data: undefined }) }));
vi.mock('@/hooks/useEventRaffleConfig', () => ({
  useEventRaffleConfig: () => ({ config: null, loading: false, refresh: vi.fn() }),
}));
vi.mock('@/modules/event-page/bento/modals/RaffleEntryDialog', () => ({ RaffleEntryDialog: () => null }));
vi.mock('@/modules/event-page/bento/BentoGrid', () => ({
  BLOCK_COLORS: { raffle: 'x' }, BLOCK_TITLES: { raffle: 'Raffle' },
}));
vi.mock('@/modules/event-page/bento/BentoTile', () => ({
  BentoTile: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
}));

import { RaffleBlock } from '../RaffleBlock';

const mount = () => render(<MemoryRouter><RaffleBlock eventId={EVENT_ID} box={openBox()} /></MemoryRouter>);
const names = ['Ana', 'Ben', 'Cy', 'Di', 'Eli', 'Flo', 'Gus', 'Hal'];

beforeEach(() => {
  cleanup();
  window.sessionStorage.clear();
  window.localStorage.clear();
  const s = BOARD_SHAPES.find((x) => x.json !== null)!;
  const json = { ...(s.json as Record<string, unknown>), winners: names.map((n) => ({ first_name: n, night_title: 'N' })) };
  h.board = { ...h.board, data: parseRaffleBoard(json), isError: false, isLoading: false };
});

const join = () => window.localStorage.setItem('bcal_raffle_pool_joined', '1');

describe('RaffleBlock winners wall', () => {
  it('joined: keep-list renders with the wall and the more-chances line', () => {
    join();
    mount();
    expect(screen.getByText('Win a free night')).toBeTruthy();
    expect(screen.getByTestId('raffle-youre-in')).toBeTruthy();
    expect(screen.getByTestId('raffle-more-chances')).toBeTruthy();
    expect(screen.getByTestId('raffle-winners-wall')).toBeTruthy();
  });
  it('joined: 6 winners, warm copy, no rejection words', () => {
    join();
    const { container } = mount();
    expect(screen.getAllByTestId('raffle-wall-winner')).toHaveLength(6);
    expect(screen.getByText('Recent winners')).toBeTruthy();
    expect(screen.getByText('This could be you next.')).toBeTruthy();
    expect(container.textContent).not.toMatch(/\b(lost|lose|rejected|not picked)\b/i);
  });
  it('not joined: no wall', () => {
    mount();
    expect(screen.queryByTestId('raffle-winners-wall')).toBeNull();
    expect(screen.getByText('Free to enter')).toBeTruthy();
  });
  it('two Marias stay two people, each with their own photo (B75, hunt_w3_b75_fixed)', () => {
    const board = parseRaffleBoard(null);
    board.winners = [
      { firstName: 'Maria', nightTitle: 'N', wonAt: null, lastInitial: 'A', avatarUrl: 'a.jpg' },
      { firstName: 'Maria', nightTitle: 'N', wonAt: null, profileSlug: 'maria-b' },
      { firstName: 'Maria', nightTitle: 'M', wonAt: null, profileSlug: 'maria-b', avatarUrl: 'b.jpg' },
    ];
    expect(recentWinnersForWall(board)).toEqual([
      { firstName: 'Maria', avatarUrl: 'a.jpg' },
      { firstName: 'Maria', avatarUrl: 'b.jpg' },
    ]);
  });
  it('recentWinnersForWall: empty board gives none', () => {
    expect(recentWinnersForWall(parseRaffleBoard(null))).toEqual([]);
  });
});
