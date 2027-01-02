// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import RaffleWin from '../RaffleWin';

const h = vi.hoisted(() => ({ rpc: vi.fn(), auth: { user: null as unknown, isLoading: false } }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => h.rpc(...a) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => h.auth }));

const STATE = 'raffle_win_keep_in_state_v1';
const CLAIM = 'raffle_win_claim_link_v1';
const HEAD = 'You have a new free night';
const KEPT = 'No nights open right now';
const GONE = 'This free night has gone to someone else';
const ok = (data: unknown) => ({ data, error: null });
const newer = ok({ ok: false, reason: 'newer_win', newer_token: 'new-tok' });
const kept = ok({ ok: false, reason: 'newer_win_kept' });
const plain = ok({ ok: true, ended: false, paused: false });
const won = ok({ ok: true, win: { id: 'w1', state: 'contacted' }, open_nights: [{ occurrence_id: 'o1', title: 'Friday Bachata', start_local: '2026-12-04T20:00:00' }] });
const down = new Error('offline');

/** Answers per token and function, in turn; the last one repeats. */
function setup(map: Record<string, Record<string, unknown[]>>) {
  h.rpc.mockImplementation(async (fn: string, args?: { p_link_token?: string }) => {
    const q = map[args?.p_link_token ?? '']?.[fn];
    const v = q ? (q.length > 1 ? q.shift() : q[0]) : ok(null);
    if (v instanceof Error) throw v;
    return v;
  });
}
let go: (to: string) => void = () => {};
function Probe() {
  const nav = useNavigate();
  useEffect(() => { go = nav; }, [nav]);
  const l = useLocation();
  return <output data-testid="at">{l.pathname + l.search}</output>;
}
const open = () => render(
  <MemoryRouter initialEntries={['/raffle/win/old']}>
    <Probe />
    <Routes><Route path="/raffle/win/:token" element={<RaffleWin />} /></Routes>
  </MemoryRouter>,
);
const at = () => screen.getByTestId('at').textContent;
const calls = (fn: string) => h.rpc.mock.calls.filter((c) => c[0] === fn);
const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); sessionStorage.clear(); h.auth = { user: { id: 'u1', is_anonymous: false }, isLoading: false }; });

describe('RaffleWin newer win', () => {
  it.each([
    ['state reply', { [STATE]: [newer] }],
    ['claim reply', { [STATE]: [plain], [CLAIM]: [newer] }],
    ['failed state call', { [STATE]: [down], [CLAIM]: [newer] }],
  ])('new, from the %s: the button opens the newer link straight on the nights', async (_k, old) => {
    setup({ old, 'new-tok': { [STATE]: [plain], [CLAIM]: [won] } });
    open();
    expect(await screen.findByText(HEAD)).toBeTruthy();
    expect(screen.getByText('That link was for an earlier win. You have a new one.')).toBeTruthy();
    tap('Pick your night');
    expect(at()).toBe('/raffle/win/new-tok?again=1');
    expect(await screen.findByText('Friday Bachata')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /choose my night/i })).toBeNull();
    expect(screen.queryByText(HEAD)).toBeNull();
  });

  it('the state reply comes before the keep-in branch: nothing is claimed', async () => {
    setup({ old: { [STATE]: [newer] } }); open();
    expect(await screen.findByText(HEAD)).toBeTruthy();
    expect(calls(CLAIM)).toHaveLength(0);
    expect(screen.queryByText(GONE)).toBeNull();
  });

  it.each([['state', { [STATE]: [kept, plain], [CLAIM]: [won] }], ['claim', { [STATE]: [plain], [CLAIM]: [kept, won] }]])(
    'kept, from the %s reply: Check again asks again and shows the new answer', async (_k, old) => {
      setup({ old }); open();
      expect(await screen.findByText(KEPT)).toBeTruthy();
      expect(screen.getByText('That link was for an earlier win. Check back soon. Your new prize is kept.')).toBeTruthy();
      const before = calls(STATE).length;
      tap('Check again');
      expect(await screen.findByRole('button', { name: /choose my night/i })).toBeTruthy();
      expect(calls(STATE)).toHaveLength(before + 1);
    });

  it.each([['throws', down], ['errors', { data: null, error: { message: 'x' } }]])(
    'claim %s: error screen with Retry, then the new screen', async (_k, bad) => {
      setup({ old: { [STATE]: [down], [CLAIM]: [bad, newer] } }); open();
      expect(await screen.findByText('Something went wrong')).toBeTruthy();
      expect(screen.queryByText(GONE)).toBeNull();
      tap('Retry');
      expect(await screen.findByText(HEAD)).toBeTruthy();
    });

  it('newer_win with no token is an error with Retry, not a dead link', async () => {
    setup({ old: { [STATE]: [ok({ ok: false, reason: 'newer_win' }), plain], [CLAIM]: [won] } }); open();
    expect(await screen.findByText('Something went wrong')).toBeTruthy();
    tap('Retry');
    expect(await screen.findByRole('button', { name: /choose my night/i })).toBeTruthy();
  });

  it('signed out: the sign-in gate first, the new screen once signed in', async () => {
    h.auth = { user: null, isLoading: false };
    sessionStorage.setItem('raffle_win_from_auth', '1');
    setup({ old: { [STATE]: [newer] } });
    const view = open();
    expect(await screen.findByText('Sign in to claim')).toBeTruthy();
    expect(screen.queryByText(HEAD)).toBeNull();
    view.unmount();
    h.auth = { user: { id: 'u1', is_anonymous: false }, isLoading: false };
    open();
    expect(await screen.findByText(HEAD)).toBeTruthy();
    expect(sessionStorage.getItem('raffle_win_from_auth')).toBeNull();
  });

  it('another link in the same tab starts fresh', async () => {
    setup({ old: { [STATE]: [kept] }, other: {} });
    open();
    expect(await screen.findByText(KEPT)).toBeTruthy();
    h.rpc.mockImplementation(() => new Promise(() => {}));
    go('/raffle/win/other');
    await waitFor(() => expect(screen.getByText(/^Loading/)).toBeTruthy());
    expect(screen.queryByText(KEPT)).toBeNull();
    expect(h.rpc.mock.calls).toContainEqual(['raffle_win_link_opened_v1', { p_link_token: 'other' }]);
  });
});
