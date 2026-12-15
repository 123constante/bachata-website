// @vitest-environment jsdom
/** W5 keep-list: every element of the prototype checklist, per state. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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

beforeEach(() => { setTestUser({ id: 'u1' }); sessionStorage.clear(); rpc.mockReset(); confetti.mockReset(); onShare.mockReset(); });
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
  it('RPC error + fresh shows failure box; Retry re-calls and success shows the ticket', async () => {
    fresh();
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'x' } }).mockResolvedValueOnce({ data: WIN(NIGHT), error: null });
    shell();
    expect((await screen.findByRole('alert')).textContent).toContain('Your free night didn\u2019t load, if you have one.');
    fireEvent.click(screen.getByTestId('raffle-win-retry'));
    expect(await screen.findByTestId('raffle-win-qr')).toBeTruthy();
    expect(rpc.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByTestId('raffle-win-retry')).toBeNull();
  });
  it('thrown RPC + fresh shows failure card', async () => {
    fresh(); rpc.mockRejectedValue(new Error('net'));
    shell();
    expect(await screen.findByTestId('raffle-win-retry')).toBeTruthy();
  });
  it('RPC error + not fresh still shows the failure box (the switch is always on)', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'x' } });
    shell();
    expect(await screen.findByTestId('raffle-win-load-failed')).toBeTruthy();
  });
  it('RPC error + fresh shows failure card too', async () => {
    fresh(); rpc.mockResolvedValue({ data: null, error: { message: 'x' } });
    shell();
    expect(await screen.findByTestId('raffle-win-retry')).toBeTruthy();
  });
});
