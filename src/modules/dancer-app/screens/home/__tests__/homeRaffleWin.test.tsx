// @vitest-environment jsdom
/** W5 keep-list: every element of the prototype checklist, per state. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { setTestUser } from '@/modules/dancer-app/shell/testAuth';
import { parseMyWins, RAFFLE_FRESH_KEY, winDateLine } from '../raffleWinModel';

vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
const ff = vi.hoisted(() => ({ fixes: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'raffleWinFixes' ? ff.fixes : (t as Record<string | symbol, unknown>)[k]) }) };
});
const rpc = vi.fn();
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => rpc(...a) }));
const confetti = vi.fn();
vi.mock('canvas-confetti', () => ({ default: () => confetti() }));
vi.mock('../../../../tickets/TicketQrCode', () => ({ default: ({ token }: { token: string }) => <svg data-testid="ticket-qr" data-token={token} /> }));

import HomeRaffleWin from '../homeRaffleWin';

const NIGHT = { title: 'Noche Dominicana', start_local: '2026-11-26T21:00', venue_name: 'The Copper Room', poster_url: 'https://x/f.jpg' };
const WIN = (night: unknown) => [{ win: { id: 'w1', state: 'locked', qr_token: 'a'.repeat(64), night } }];
const shell = () => render(<QueryClientProvider client={new QueryClient()}><HomeRaffleWin onShare={onShare} /></QueryClientProvider>);
const onShare = vi.fn();

beforeEach(() => { ff.fixes = false; setTestUser({ id: 'u1' }); sessionStorage.clear(); rpc.mockReset(); confetti.mockReset(); onShare.mockReset(); });
afterEach(cleanup);

describe('model', () => {
  it('formats the date and maps rows', () => {
    expect(winDateLine('2026-11-26T21:00')).toBe('Thursday 26 Nov');
    expect(parseMyWins(WIN(NIGHT))?.night?.dateLine).toBe('Thursday 26 Nov');
    expect(parseMyWins(WIN(null))?.night).toBeNull();
    expect(parseMyWins([])).toBeNull();
    expect(parseMyWins({ ok: false })).toBeNull();
    expect(parseMyWins([{ win: { state: 'cancelled', qr_token: 'x' } }])).toBeNull();
  });
});

describe('raffleWinFixes load-failure card', () => {
  const fresh = () => sessionStorage.setItem(RAFFLE_FRESH_KEY, '1');
  it('flag OFF: RPC error + fresh renders nothing', async () => {
    fresh(); rpc.mockResolvedValue({ data: null, error: { message: 'x' } });
    const { container } = shell();
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(container.innerHTML).toBe('');
  });
  it('flag ON: RPC error + fresh shows failure card; Retry re-calls and success shows the ticket', async () => {
    ff.fixes = true; fresh();
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'x' } }).mockResolvedValueOnce({ data: WIN(NIGHT), error: null });
    shell();
    expect((await screen.findByRole('alert')).textContent).toBe('Your QR didn\u2019t load. Check your connection.');
    expect(screen.getByText('Your dashboard')).toBeTruthy();
    fireEvent.click(screen.getByTestId('raffle-win-retry'));
    expect(await screen.findByTestId('raffle-win-qr')).toBeTruthy();
    expect(rpc.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByTestId('raffle-win-retry')).toBeNull();
  });
  it('flag ON: thrown RPC + fresh shows failure card', async () => {
    ff.fixes = true; fresh(); rpc.mockRejectedValue(new Error('net'));
    shell();
    expect(await screen.findByTestId('raffle-win-retry')).toBeTruthy();
  });
  it('flag ON: RPC error + not fresh renders nothing', async () => {
    ff.fixes = true; rpc.mockResolvedValue({ data: null, error: { message: 'x' } });
    const { container } = shell();
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(container.innerHTML).toBe('');
  });
  it('flag ON: RPC error + fresh shows failure card too', async () => {
    ff.fixes = true; fresh(); rpc.mockResolvedValue({ data: null, error: { message: 'x' } });
    shell();
    expect(await screen.findByTestId('raffle-win-retry')).toBeTruthy();
  });
});
