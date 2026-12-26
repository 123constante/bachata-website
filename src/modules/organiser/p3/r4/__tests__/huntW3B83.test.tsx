// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const raffle = vi.hoisted(() => vi.fn());
vi.mock('../../events/raffle/raffleApi', () => ({ raffleNightsQueryKey: (id: string) => ['rn', id], fetchRaffleNights: () => raffle() }));
import { PastEventsSheet } from '../PastSheets';

const nights = (n: number) => Array.from({ length: n }, (_, i) => {
  const date = new Date(Date.UTC(2026, 10, 26) - i * 7 * 864e5).toISOString().slice(0, 10);
  return { occurrenceId: `o${i}`, date, chip: 'past', winner: null };
});
const mount = (n: number, onPick = vi.fn()) => {
  raffle.mockResolvedValue({ kind: 'ok', read: { nights: nights(n) } });
  render(<QueryClientProvider client={new QueryClient()}><PastEventsSheet seriesId="s1" today="2026-12-01" onPick={onPick} onClose={vi.fn()} /></QueryClientProvider>);
  return onPick;
};
afterEach(cleanup);

it.each([[1, 0], [12, 0], [13, 1], [73, 6]])('hunt_w3_b83_fixed: %i past nights are all reached after %i taps on Show older', async (n, taps) => {
  const onPick = mount(n);
  expect(await screen.findAllByTestId('pst-old')).toHaveLength(Math.min(n, 12));
  for (let i = 0; i < taps; i += 1) fireEvent.click(screen.getByTestId('pst-older'));
  const rows = screen.getAllByTestId('pst-old');
  expect(rows).toHaveLength(n);
  expect(screen.queryByTestId('pst-older')).toBeNull();
  fireEvent.click(rows[n - 1]);
  expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ occ: `o${n - 1}` }));
});
