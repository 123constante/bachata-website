// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({ count: vi.fn(), raffle: vi.fn() }));
vi.mock('../../dash/pastNights', () => ({ fetchNightCount: (...a: unknown[]) => h.count(...a) }));
vi.mock('../../events/raffle/raffleApi', () => ({ raffleNightsQueryKey: (id: string) => ['rn', id], fetchRaffleNights: () => h.raffle() }));
import { PastDateSheet, PastEventsSheet } from '../PastSheets';

const night = (date: string, o: Record<string, unknown> = {}) => ({ occurrenceId: `occ-${date}`, date, chip: 'past', winner: null, ...o });
const read = (nights: unknown[]) => ({ kind: 'ok', read: { nights } });
const qc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(<QueryClientProvider client={qc()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);
afterEach(() => { cleanup(); h.count.mockReset(); h.raffle.mockReset(); });

const D = '2026-12-04';
const sheet = (o = {}) => <PastDateSheet d={{ seriesId: 's1', date: D, occ: `occ-${D}`, ...o }} onClose={() => {}} />;

describe('past date sheet', () => {
  const cases: { name: string; count: unknown; nights: unknown[]; tiles: string[] }[] = [
    { name: 'sales and winner', count: { ticketsSold: 38, cameIn: 31 }, nights: [night(D, { winner: { firstName: 'Ana' } })], tiles: ['pst-sold', 'pst-came', 'pst-winner'] },
    { name: 'sales, no winner', count: { ticketsSold: 38, cameIn: 31 }, nights: [night(D)], tiles: ['pst-sold', 'pst-came'] },
    { name: 'no sales, winner', count: { ticketsSold: 0, cameIn: 0 }, nights: [night(D, { winner: { firstName: 'Ana' } })], tiles: ['pst-winner'] },
    { name: 'null sales never 0', count: { ticketsSold: null, cameIn: null }, nights: [night(D)], tiles: [] },
    { name: 'winner without first name', count: { ticketsSold: null, cameIn: null }, nights: [night(D, { winner: { firstName: null } })], tiles: [] },
  ];
  for (const c of cases) {
    it(c.name, async () => {
      h.count.mockResolvedValue(c.count); h.raffle.mockResolvedValue(read(c.nights));
      wrap(sheet());
      await waitFor(() => expect(screen.getByTestId('pst-why')).toBeTruthy());
      for (const t of ['pst-sold', 'pst-came', 'pst-winner']) expect(!!screen.queryByTestId(t)).toBe(c.tiles.includes(t));
      expect(screen.getByTestId('pst-why').textContent).toBe('This event is over, so it can’t be changed.');
      expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Friday 4 December');
      if (c.tiles.length) expect(screen.getByTestId(c.tiles[0]).closest('a')).toBeNull(); // B77: figures, not buttons
    });
  }
  it('cancelled night: its own line, no tiles', async () => {
    h.count.mockResolvedValue({ ticketsSold: 5, cameIn: 0 }); h.raffle.mockResolvedValue(read([night(D, { chip: 'cancelled' })]));
    wrap(sheet());
    await waitFor(() => expect(screen.getByTestId('pst-why').textContent).toBe('This event was cancelled.'));
    expect(screen.queryByTestId('pst-tiles')).toBeNull();
  });
  it('no occurrence id: no reads, only the over line', () => {
    wrap(sheet({ occ: null }));
    expect(screen.getByTestId('pst-why').textContent).toContain('over');
    expect(h.count).not.toHaveBeenCalled(); expect(h.raffle).not.toHaveBeenCalled();
  });
  it('read error stays open, Try again recovers', async () => {
    h.count.mockRejectedValue(new Error('x')); h.raffle.mockResolvedValue(read([night(D)]));
    wrap(sheet());
    await waitFor(() => expect(screen.getByTestId('pst-error')).toBeTruthy(), { timeout: 4000 });
    h.count.mockResolvedValue({ ticketsSold: 2, cameIn: 1 });
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByTestId('pst-retry'));
    await waitFor(() => expect(screen.getByTestId('pst-sold').textContent).toBe('2Sold'));
  });
});

describe('past events sheet', () => {
  const today = '2026-12-11';
  const mk = (n: number) => Array.from({ length: n }, (_, i) => night(`2026-0${(i % 9) + 1}-${String(10 + Math.floor(i / 9)).padStart(2, '0')}`));
  for (const [n, want] of [[0, 0], [3, 3], [30, 12]] as const) {
    it(`${n} past nights shows ${want}`, async () => {
      h.raffle.mockResolvedValue(read(mk(n)));
      wrap(<PastEventsSheet seriesId="s1" today={today} onPick={() => {}} onClose={() => {}} />);
      if (want === 0) { await waitFor(() => expect(screen.getByTestId('pst-none').textContent).toBe('No past events yet.')); return; }
      await waitFor(() => expect(screen.getAllByTestId('pst-old')).toHaveLength(want));
      const dates = screen.getAllByTestId('pst-old').map((e) => e.getAttribute('data-date') as string);
      // Timeline look: the list reads newest first (was oldest first, scrolled to the newest).
      expect([...dates].sort().reverse()).toEqual(dates);
    });
  }
  it('refused read: error block with Try again, never "No past events yet."', async () => {
    h.raffle.mockResolvedValue({ kind: 'refused' });
    wrap(<PastEventsSheet seriesId="s1" today={today} onPick={() => {}} onClose={() => {}} />);
    await waitFor(() => expect(screen.getByTestId('pst-error')).toBeTruthy());
    expect(screen.getByTestId('pst-retry').textContent).toBe('Try again');
    expect(screen.queryByTestId('pst-none')).toBeNull();
  });
  // Timeline look: a row reads weekday and day under its month heading (was one tile with all three).
  it('row reads weekday and day, under its month', async () => {
    h.raffle.mockResolvedValue(read([night('2026-11-20')]));
    wrap(<PastEventsSheet seriesId="s1" today={today} onPick={() => {}} onClose={() => {}} />);
    await waitFor(() => expect(screen.getByTestId('pst-old').querySelector('.dt')?.textContent).toBe('Friday 20'));
    expect(screen.getByRole('heading', { name: 'November' })).toBeTruthy();
  });
  it('30 nights: the newest 12 are kept', async () => {
    h.raffle.mockResolvedValue(read(mk(30)));
    wrap(<PastEventsSheet seriesId="s1" today={today} onPick={() => {}} onClose={() => {}} />);
    await waitFor(() => expect(screen.getAllByTestId('pst-old')).toHaveLength(12));
    const all = mk(30).map((x) => x.date).sort();
    expect(screen.getAllByTestId('pst-old').map((e) => e.getAttribute('data-date'))).toEqual(all.slice(-12).reverse());
  });
  it('cancelled and future nights left out; a tile opens the date', async () => {
    h.raffle.mockResolvedValue(read([night('2026-11-20'), night('2026-11-27', { chip: 'cancelled' }), night('2026-12-18', { chip: 'open' })]));
    const pick = vi.fn();
    wrap(<PastEventsSheet seriesId="s1" today={today} onPick={pick} onClose={() => {}} />);
    await waitFor(() => expect(screen.getAllByTestId('pst-old')).toHaveLength(1));
    fireEvent.click(screen.getByTestId('pst-old'));
    expect(pick).toHaveBeenCalledWith({ seriesId: 's1', date: '2026-11-20', occ: 'occ-2026-11-20' });
  });
});
