// @vitest-environment jsdom
/** W5 keep-list: every element of the prototype checklist, per state. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { setTestUser } from '@/modules/dancer-app/shell/testAuth';
import { parseMyWins, RAFFLE_FRESH_KEY, winDateLine } from '../raffleWinModel';

vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
const ff = vi.hoisted(() => ({ fixes: false, golden: false }));
vi.mock('@/lib/featureFlags', async (orig) => {
  const m = await orig<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'raffleWinFixes' ? ff.fixes : k === 'raffleGoldenTicket' ? ff.golden : (t as Record<string | symbol, unknown>)[k]) }) };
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

beforeEach(() => { ff.fixes = false; ff.golden = false; setTestUser({ id: 'u1' }); sessionStorage.clear(); rpc.mockReset(); confetti.mockReset(); onShare.mockReset(); });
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

describe('ticket card', () => {
  it('fresh: banner, scroll link, flyer, title, date, venue, QR, caption, share, confetti', async () => {
    sessionStorage.setItem(RAFFLE_FRESH_KEY, '1');
    rpc.mockResolvedValue({ data: WIN(NIGHT), error: null });
    const scroll = vi.fn(); Element.prototype.scrollIntoView = scroll;
    shell();
    expect(await screen.findByText('You are in')).toBeTruthy();
    expect(screen.getByText('Your free night')).toBeTruthy();
    expect(screen.getByTestId('raffle-win-flyer')).toBeTruthy();
    expect(screen.getByText('Noche Dominicana')).toBeTruthy();
    expect(screen.getByText('Thursday 26 Nov')).toBeTruthy();
    expect(screen.getByText('The Copper Room')).toBeTruthy();
    expect(screen.getByTestId('raffle-win-qr')).toBeTruthy();
    expect(screen.getByText('Show this at the door.')).toBeTruthy();
    const qr = screen.getByTestId('raffle-win-qr'); const share = screen.getByText('Share my win');
    expect(qr.compareDocumentPosition(share) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(screen.getByText('Saved in your dashboard. We have emailed it to you.'));
    expect(scroll).toHaveBeenCalled();
    fireEvent.click(share); expect(onShare).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(confetti).toHaveBeenCalledTimes(1));
    expect(sessionStorage.getItem(RAFFLE_FRESH_KEY)).toBeNull();
  });

  it('return visit: dashboard h1, no banner, no confetti, no share', async () => {
    rpc.mockResolvedValue({ data: WIN(NIGHT), error: null });
    shell();
    expect(await screen.findByText('Your dashboard')).toBeTruthy();
    expect(screen.queryByText('You are in')).toBeNull();
    expect(screen.queryByText('Share my win')).toBeNull();
    expect(confetti).not.toHaveBeenCalled();
  });

  it('night unknown: locked line, QR, no flyer, no share even when fresh', async () => {
    sessionStorage.setItem(RAFFLE_FRESH_KEY, '1');
    rpc.mockResolvedValue({ data: WIN(null), error: null });
    shell();
    expect(await screen.findByText('Your night is locked.')).toBeTruthy();
    expect(screen.getByTestId('raffle-win-qr')).toBeTruthy();
    expect(screen.queryByTestId('raffle-win-flyer')).toBeNull();
    expect(screen.queryByText('Share my win')).toBeNull();
  });

  it('QR opens the door view; back returns to the dashboard', async () => {
    rpc.mockResolvedValue({ data: WIN(NIGHT), error: null });
    shell();
    fireEvent.click(await screen.findByTestId('raffle-win-qr'));
    expect(await screen.findByTestId('raffle-door-view')).toBeTruthy();
    expect(screen.getByText('Show this at the door.')).toBeTruthy();
    expect(screen.getByText('This code does not expire. Your organiser can cancel it.')).toBeTruthy();
    fireEvent.click(screen.getByText('Back to my dashboard'));
    expect(await screen.findByTestId('raffle-win-card')).toBeTruthy();
  });

  it('QR encodes the door URL, on the card and in the full-screen view', async () => {
    rpc.mockResolvedValue({ data: WIN(NIGHT), error: null });
    shell();
    const want = `${window.location.origin}/raffle/door/${'a'.repeat(64)}`;
    await screen.findByTestId('raffle-win-qr');
    expect((await screen.findByTestId('ticket-qr')).getAttribute('data-token')).toBe(want);
    fireEvent.click(screen.getByTestId('raffle-win-qr'));
    await screen.findByTestId('raffle-door-view');
    expect((await screen.findByTestId('ticket-qr')).getAttribute('data-token')).toBe(want);
  });

  it('attended win: You\'re in, no QR, no enlarge, keeps title/date/venue', async () => {
    rpc.mockResolvedValue({ data: [{ win: { id: 'w1', state: 'attended', attended: true, qr_token: 'a'.repeat(64), night: NIGHT } }], error: null });
    shell();
    expect(await screen.findByText('You\u2019re in. Enjoy the night')).toBeTruthy();
    expect(screen.queryByTestId('raffle-win-qr')).toBeNull();
    expect(screen.queryByTestId('ticket-qr')).toBeNull();
    expect(screen.queryByText('Show this at the door.')).toBeNull();
    expect(screen.getByText('Noche Dominicana')).toBeTruthy();
    expect(screen.getByText('The Copper Room')).toBeTruthy();
  });

  it.each([[[]], [{ ok: false }]])('no win (%j): no card at all', async (data) => {
    rpc.mockResolvedValue({ data, error: null });
    const { container } = shell();
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(container.innerHTML).toBe('');
  });

  it('signed out or RPC error: nothing, and no call when signed out', async () => {
    setTestUser(null);
    const { container } = shell();
    expect(container.innerHTML).toBe('');
    expect(rpc).not.toHaveBeenCalled();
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
    expect(await screen.findByTestId('raffle-win-ticket')).toBeTruthy();
    expect(rpc).toHaveBeenCalledTimes(2);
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
  it('flag ON + golden on: RPC error + fresh shows failure card too', async () => {
    ff.fixes = true; ff.golden = true; fresh(); rpc.mockResolvedValue({ data: null, error: { message: 'x' } });
    shell();
    expect(await screen.findByTestId('raffle-win-retry')).toBeTruthy();
  });
});
