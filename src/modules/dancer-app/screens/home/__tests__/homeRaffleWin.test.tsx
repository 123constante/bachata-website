// @vitest-environment jsdom
/** W5 keep-list: every element of the prototype checklist, per state. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

describe('B67: a failed refresh never removes a good ticket', () => {
  const ok = (data: unknown) => ({ data, error: null });
  const ERR = { data: null, error: { message: 'x' } };
  const PICK = { id: 'w2', state: 'contacted', pick_again: { reason: 'cancelled', old_night: '2026-12-22', choose_by: '2027-02-22', pick_path: '/raffle/win/tok?again=1' } };
  const client = () => new QueryClient();
  const ui = (qc: QueryClient) => <MemoryRouter><QueryClientProvider client={qc}><HomeRaffleWin /></QueryClientProvider></MemoryRouter>;
  /** The first wins read answers `first`, every later one `rest`; the profile read shares the mock and is not counted. */
  const reads = (first: unknown, rest: () => Promise<unknown>) => {
    let n = 0;
    rpc.mockReset();
    rpc.mockImplementation((fn: string) => (fn !== 'raffle_my_wins_v1' ? Promise.resolve(ERR) : n++ === 0 ? Promise.resolve(first) : rest()));
  };
  const winReads = () => rpc.mock.calls.filter((c) => c[0] === 'raffle_my_wins_v1').length;
  /** Open the door view and press Done: Home re-reads the wins. */
  const doorAndBack = async () => {
    fireEvent.click(await screen.findByTestId('raffle-win-qr'));
    fireEvent.click(await screen.findByRole('button', { name: /done/i }));
    await waitFor(() => expect(winReads()).toBe(2));
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  };

  it.each([
    ['an error reply', () => Promise.resolve(ERR)],
    ['a thrown read', () => Promise.reject(new Error('net'))],
    ['an unknown reply', () => Promise.resolve(ok({ ok: false }))],
  ])('door, Done, then %s: the QR stays', async (_n, second) => {
    reads(ok({ ok: true, wins: WIN(NIGHT) }), second);
    render(ui(client()));
    await doorAndBack();
    expect(screen.getByTestId('raffle-win-qr')).toBeTruthy();
    expect(screen.queryByTestId('raffle-win-load-failed')).toBeNull();
  });
  it('coming back to Home with no signal keeps the ticket, and the pick-again card', async () => {
    for (const [wins, words] of [[WIN(NIGHT), 'Tap to show at the door'], [[PICK], 'Choose another event']] as const) {
      reads(ok(wins), () => Promise.resolve(ERR));
      const qc = client();
      const first = render(ui(qc));
      expect(await screen.findByText(words)).toBeTruthy();
      first.unmount();
      render(ui(qc));
      await waitFor(() => expect(winReads()).toBe(2));
      await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
      expect(screen.getByText(words)).toBeTruthy();
      cleanup();
    }
  });
  it('a good reply with no win takes the ticket away', async () => {
    reads(ok(WIN(NIGHT)), () => Promise.resolve(ok({ ok: true, wins: [] })));
    render(ui(client()));
    await doorAndBack();
    expect(screen.queryByTestId('raffle-win-card')).toBeNull();
    expect(screen.queryByTestId('raffle-win-load-failed')).toBeNull();
  });
  it('another person signs in and their read fails: never the first person\u2019s QR', async () => {
    reads(ok(WIN(NIGHT)), () => Promise.resolve(ERR));
    const qc = client();
    const r = render(ui(qc));
    expect(await screen.findByTestId('raffle-win-qr')).toBeTruthy();
    setTestUser({ id: 'u2' });
    r.rerender(ui(qc));
    expect(screen.queryByTestId('raffle-win-qr')).toBeNull();
    expect(await screen.findByTestId('raffle-win-load-failed')).toBeTruthy();
    expect(screen.queryByTestId('raffle-win-qr')).toBeNull();
  });
  it.each([[{ ok: false }], [null], ['x'], [{ wins: null }]])('unknown first reply %j: failed, not "no win"', async (data) => {
    rpc.mockResolvedValue(ok(data));
    render(ui(client()));
    expect(await screen.findByTestId('raffle-win-load-failed')).toBeTruthy();
  });
  it('just won, but the older cached answer said "no win" and the re-read fails: the failure box, not nothing', async () => {
    reads(ok([]), () => Promise.resolve(ERR));
    const qc = client();
    const first = render(ui(qc));
    await waitFor(() => expect(qc.getQueryCache().getAll().some((q) => q.state.status === 'success')).toBe(true));
    first.unmount();
    await new Promise((r) => setTimeout(r, 5));
    sessionStorage.setItem(RAFFLE_FRESH_KEY, '1');
    render(ui(qc));
    expect(await screen.findByTestId('raffle-win-load-failed')).toBeTruthy();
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
