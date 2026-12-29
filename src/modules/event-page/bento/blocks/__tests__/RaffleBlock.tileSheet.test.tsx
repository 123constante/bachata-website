// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { parseRaffleBoard } from '@/lib/raffleBoard';
import { BOARD_SHAPES, EVENT_ID, openBox } from '@/lib/__tests__/raffleBoardFixtures';

const h = vi.hoisted(() => ({
  flag: { raffleV2: true, rafflesPage: false } as Record<string, boolean>,
  board: { data: undefined as unknown, isError: false, isLoading: false, refetch: vi.fn() },
  dialogProps: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/lib/featureFlags', () => ({ flags: h.flag }));
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: vi.fn() } }));
vi.mock('@/hooks/useRaffleBoard', () => ({ useRaffleBoard: () => h.board }));
// The always-on winners strip (its own tests: RaffleBlock.winnersStrip.test) needs no RPC here.
vi.mock('@/lib/raffleWinnersWall', () => ({ useWinnersStrip: () => ({ data: undefined }) }));
vi.mock('@/hooks/useEventRaffleConfig', () => ({
  useEventRaffleConfig: () => ({ config: null, loading: false, refresh: vi.fn() }),
}));
vi.mock('@/modules/event-page/bento/modals/RaffleEntryDialog', () => ({
  RaffleEntryDialog: (p: Record<string, unknown>) => { h.dialogProps.push(p); return null; },
}));
vi.mock('@/modules/event-page/bento/BentoGrid', () => ({
  BLOCK_COLORS: { raffle: 'x' }, BLOCK_TITLES: { raffle: 'Raffle' },
}));
vi.mock('@/modules/event-page/bento/BentoTile', () => ({
  BentoTile: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
}));

import { RaffleBlock } from '../RaffleBlock';

// Reduced motion: the lever opens the entry dialog at once, with no spin to wait for.
const reducedMotion = () => {
  window.matchMedia = ((q: string) => ({ matches: q.includes('prefers-reduced-motion'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
};
const mount = () => render(<MemoryRouter><RaffleBlock eventId={EVENT_ID} box={openBox()} /></MemoryRouter>);

beforeEach(() => {
  cleanup();
  window.sessionStorage.clear();
  window.localStorage.clear();
  h.dialogProps.length = 0;
  h.flag.raffleV2 = true;
  h.flag.rafflesPage = false;
  // An event that is in the raffle (the box is not shown otherwise); the Date is the fixture's week.
  const s = BOARD_SHAPES.find((x) => x.tileInRaffle)!;
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-05T12:00:00Z'));
  h.board = { ...h.board, data: parseRaffleBoard(s.json), isError: false, isLoading: false };
});

describe('RaffleBlock tile sheet', () => {
  it('shows the machine and hands the dialog the redesign sheet', () => {
    mount();
    expect(screen.getByTestId('raffle-box').textContent).toContain('WIN \u2014 a free night');
    expect(screen.getByText('Free to enter')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pull the lever to enter the raffle' })).toBeTruthy();
    expect(h.dialogProps[h.dialogProps.length - 1]?.redesign).toBe(true);
    expect(h.dialogProps[h.dialogProps.length - 1]?.open).toBe(false);
  });
  it('a pull opens the entry dialog after the spin', () => {
    vi.useRealTimers();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-05T12:00:00Z'));
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Pull the lever to enter the raffle' }));
    act(() => { vi.advanceTimersByTime(2400); });
    expect(h.dialogProps[h.dialogProps.length - 1]?.open).toBe(false);
    act(() => { vi.advanceTimersByTime(200); });
    expect(h.dialogProps[h.dialogProps.length - 1]?.open).toBe(true);
    vi.useRealTimers();
  });
  it('reduced motion: a pull opens the entry dialog at once', () => {
    const before = window.matchMedia;
    reducedMotion();
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Pull the lever to enter the raffle' }));
    expect(h.dialogProps[h.dialogProps.length - 1]?.open).toBe(true);
    window.matchMedia = before;
  });
  it('rafflesPage off: no See who won link', () => {
    mount();
    expect(screen.queryByTestId('raffle-see-who-won')).toBeNull();
  });
});
