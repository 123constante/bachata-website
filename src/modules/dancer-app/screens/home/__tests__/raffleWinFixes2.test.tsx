// @vitest-environment jsdom
/** raffleWinFixes2: model, home card and status pages; switch off = today, on = the fixes. */
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { setTestUser } from '@/modules/dancer-app/shell/testAuth';
import { parseMyWins } from '../raffleWinModel';

vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
const rpc = vi.fn();
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => rpc(...a) }));
vi.mock('canvas-confetti', () => ({ default: () => undefined }));
vi.mock('../../../../tickets/TicketQrCode', () => ({ default: () => <svg data-testid="ticket-qr" /> }));
vi.mock('../../../api/useMyDancerEdit', () => ({ useMyDancerEdit: () => ({ data: { first_name: 'Maya', avatar_url: null } }) }));
const flag = vi.hoisted(() => ({ fx: true }));
vi.mock('@/lib/featureFlags', () => ({ flags: {
  raffleGoldenTicket: true, homeGoldenLook: true, raffleWinCopyV2: false, raffleWinFixes: false, raffleWinPolish: false,
  get raffleWinFixes2() { return flag.fx; },
} }));
vi.mock('@/lib/londonDate', () => ({ londonTodayKey: () => '2026-11-26' }));

import HomeRaffleWin from '../homeRaffleWin';
import StatusScreen from '../../../../raffle-win/screens/StatusScreen';

const TOKEN = 'a'.repeat(64);
const NIGHT = { title: 'Noche', start_local: '2026-11-29T20:00', end_local: '2026-11-30T02:00', venue_name: 'Copper', poster_url: 'https://x/f.jpg' };
const locked = [{ win: { id: 'w1', state: 'locked', qr_token: TOKEN, night: NIGHT } }];
const scanned = (night: unknown = NIGHT) => [{ win: { id: 'w2', state: 'attended', qr_token: null, night } }];
const shell = () => render(<QueryClientProvider client={new QueryClient()}><HomeRaffleWin /></QueryClientProvider>);

beforeEach(() => { flag.fx = true; setTestUser({ id: 'u1' }); sessionStorage.clear(); rpc.mockReset(); });
afterEach(cleanup);

describe('parseMyWins scanned win', () => {
  it('off: skipped', () => expect(parseMyWins(scanned())).toBeNull());
  it('on: a card, attended, no token', () => {
    const c = parseMyWins(scanned(), true, '2026-11-30');
    expect(c?.attended).toBe(true);
    expect(c?.qrToken).toBe('');
  });
  it('on: night over, no night, no date = no card', () => {
    expect(parseMyWins(scanned(), true, '2026-12-01')).toBeNull();
    expect(parseMyWins(scanned(null), true, '2026-11-26')).toBeNull();
    expect(parseMyWins(scanned({ title: 'x' }), true, '2026-11-26')).toBeNull();
  });
  it('on: falls back to start_local', () => {
    expect(parseMyWins(scanned({ ...NIGHT, end_local: null }), true, '2026-11-29')).not.toBeNull();
    expect(parseMyWins(scanned({ ...NIGHT, end_local: null }), true, '2026-11-30')).toBeNull();
  });
  it('on: a locked win with a token beats a scanned one', () => {
    expect(parseMyWins([...scanned(), ...locked], true, '2026-11-26')?.qrToken).toBe(TOKEN);
  });
});

describe('home card', () => {
  it('flyer shows whole, blurred backdrop, no title in box; switch off keeps the gradient', async () => {
    rpc.mockResolvedValue({ data: locked, error: null });
    shell();
    const fly = await screen.findByTestId('raffle-win-flyer');
    expect(fly.style.objectFit).toBe('contain');
    expect(screen.queryByTestId('gt-flyer-title')).toBeNull();
    expect(screen.getByTestId('gt-heading').style.color).toBe('var(--b-ink, var(--da-text))');
    fireEvent.error(fly);
    expect(await screen.findByTestId('gt-flyer-title')).toBeTruthy();
    cleanup();
    flag.fx = false;
    rpc.mockResolvedValue({ data: locked, error: null });
    shell();
    expect(await screen.findByTestId('gt-flyer-title')).toBeTruthy();
    expect(screen.queryByTestId('raffle-win-flyer')).toBeNull();
  });
  it('scanned win shows You\u2019re in with a 32px stamp and reloads when the door closes', async () => {
    rpc.mockResolvedValueOnce({ data: locked, error: null });
    shell();
    fireEvent.click(await screen.findByTestId('raffle-win-qr'));
    rpc.mockResolvedValueOnce({ data: scanned(), error: null });
    fireEvent.click(await screen.findByTestId('raffle-door-back'));
    expect(await screen.findByTestId('raffle-win-attended')).toBeTruthy();
    expect(screen.getByTestId('gt-stamp').style.fontSize).toBe('32px');
    expect(screen.queryByTestId('gt-flyer-title')).toBeNull();
    expect(rpc).toHaveBeenCalledTimes(2);
  });
  it('load failed shows on any visit with the new box; off shows nothing', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'x' } });
    shell();
    const box = await screen.findByTestId('raffle-win-load-failed');
    expect(box.textContent).toContain('Your free night didn\u2019t load, if you have one.');
    expect(screen.getByRole('alert')).toBeTruthy();
    rpc.mockResolvedValue({ data: locked, error: null });
    fireEvent.click(screen.getByTestId('raffle-win-retry'));
    await waitFor(() => expect(screen.getByTestId('raffle-win-card')).toBeTruthy());
    cleanup();
    flag.fx = false;
    rpc.mockResolvedValue({ data: null, error: { message: 'x' } });
    shell();
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    expect(screen.queryByTestId('raffle-win-load-failed')).toBeNull();
  });
});

describe('status pages', () => {
  const page = (kind: 'other' | 'cancel' | 'ended') => render(<MemoryRouter><StatusScreen kind={kind} /></MemoryRouter>);
  it('on: Message us wording and short page', () => {
    page('other');
    expect(screen.getByText(/Message us if that was not you/)).toBeTruthy();
    expect(screen.getByTestId('win-status-other').className).toContain('100svh-106px');
    cleanup();
    page('cancel');
    expect(screen.getByText(/Message us if you think this is a mistake/)).toBeTruthy();
    cleanup();
    page('ended');
    expect(screen.getByTestId('win-ended-message').textContent).toBe('Message us');
  });
  it('off: today', () => {
    flag.fx = false;
    page('other');
    expect(screen.getByText(/Message the organiser if that was not you/)).toBeTruthy();
    expect(screen.getByTestId('win-status-other').className).toContain('min-h-[100dvh]');
  });
});
