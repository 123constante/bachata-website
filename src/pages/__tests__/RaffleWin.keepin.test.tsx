// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RaffleWin from '../RaffleWin';

const h = vi.hoisted(() => ({ rpc: vi.fn(), navigate: vi.fn(), auth: { user: null as unknown, isLoading: false } }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => h.rpc(...a) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => h.auth }));
vi.mock('react-router-dom', async (orig) => ({ ...(await orig<typeof import('react-router-dom')>()), useNavigate: () => h.navigate, useParams: () => ({ token: 'tok' }) }));

const STATE = 'raffle_win_keep_in_state_v1';
const KEEP = 'raffle_win_keep_in_v1';
const CLAIM = 'raffle_win_claim_link_v1';
const GONE = 'This free night has gone to someone else';
const BAND = 'That did not work. Try again.';
const ok = (data: unknown) => ({ data, error: null });
const paused = ok({ ok: true, ended: true, paused: true });
const signIn = () => { h.auth = { user: { id: 'u1', is_anonymous: false }, isLoading: false }; };

/** Each function answers from its list in turn; the last answer repeats. */
function setup(map: Record<string, unknown[]>) {
  h.rpc.mockImplementation(async (fn: string) => {
    const q = map[fn];
    const v = q ? (q.length > 1 ? q.shift() : q[0]) : ok(null);
    if (v instanceof Error) throw v;
    return v;
  });
}
const go = () => render(<MemoryRouter><RaffleWin /></MemoryRouter>);
const calls = (fn: string) => h.rpc.mock.calls.filter((c) => c[0] === fn);
const tap = () => fireEvent.click(screen.getByRole('button', { name: 'Keep me in' }));

afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); sessionStorage.clear(); localStorage.clear(); h.auth = { user: null, isLoading: false }; });

describe('RaffleWin keep me in', () => {
  it('signed out and paused: the button shows with no sign-in gate', async () => {
    setup({ [STATE]: [paused] }); go();
    expect(await screen.findByText(GONE)).toBeTruthy();
    expect(screen.queryByText('Sign in to claim')).toBeNull();
    expect(calls(STATE)[0][1]).toEqual({ p_link_token: 'tok' });
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex,nofollow');
  });

  it('signed in and paused: same screen, the link is not claimed', async () => {
    signIn(); setup({ [STATE]: [paused] }); go();
    expect(await screen.findByText(GONE)).toBeTruthy();
    expect(calls(CLAIM)).toHaveLength(0);
  });

  it('shows loading and claims nothing until the check answers', () => {
    signIn(); h.rpc.mockImplementation(() => new Promise(() => {})); go();
    expect(screen.getByText(/^Loading/)).toBeTruthy();
    expect(calls(CLAIM)).toHaveLength(0);
  });

  it.each([
    ['not paused, never tapped here', ok({ ok: true, ended: true, paused: false })],
    ['not ended', ok({ ok: true, ended: false, paused: true })],
    ['unknown token', ok({ ok: false, reason: 'link_not_found' })],
    ['state error', { data: null, error: { message: 'x' } }],
    ['state throws', new Error('offline')],
  ])('%s: the page as it was', async (_k, answer) => {
    signIn();
    setup({ [STATE]: [answer], [CLAIM]: [ok({ ok: false, reason: 'link_not_found' })] });
    go();
    await waitFor(() => expect(calls(CLAIM)).toHaveLength(1));
    expect(screen.queryByRole('button', { name: 'Keep me in' })).toBeNull();
  });

  it.each([false, true])('reload after Keep me in (signed in %s): the kept screen, nothing claimed', async (inn) => {
    if (inn) signIn();
    setup({ [STATE]: [paused, ok({ ok: true, ended: true, paused: false })], [KEEP]: [ok({ ok: true, already_in: false })] });
    go(); await screen.findByText(GONE); tap();
    await screen.findByText('You are back in the draw');
    cleanup(); h.rpc.mockClear(); go();
    expect(await screen.findByText('You are back in the draw')).toBeTruthy();
    expect(calls(CLAIM)).toHaveLength(0);
    expect(calls(KEEP)).toHaveLength(0);
  });

  it('signed out and not paused: the sign-in gate as before', async () => {
    setup({ [STATE]: [ok({ ok: true, ended: false, paused: false })] }); go();
    expect(await screen.findByText('Sign in to claim')).toBeTruthy();
  });
  it.each([false, true])('tap ok (already_in %s) shows the kept screen; home goes to /', async (already) => {
    setup({ [STATE]: [paused], [KEEP]: [ok({ ok: true, already_in: already })] });
    go(); await screen.findByText(GONE); tap();
    expect(await screen.findByText('You are back in the draw')).toBeTruthy();
    expect(calls(KEEP)[0][1]).toEqual({ p_link_token: 'tok' });
    fireEvent.click(screen.getByRole('button', { name: 'Go to the home page' }));
    expect(h.navigate).toHaveBeenCalledWith('/');
  });

  it.each([
    ['refused', ok({ ok: false, reason: 'try_again' })],
    ['error', { data: null, error: { message: 'x' } }],
    ['no signal', new Error('offline')],
  ])('tap %s keeps the button with the band, then works', async (_k, answer) => {
    setup({ [STATE]: [paused], [KEEP]: [answer, ok({ ok: true, already_in: false })] });
    go(); await screen.findByText(GONE); tap();
    expect((await screen.findByRole('alert')).textContent).toBe(BAND);
    tap();
    expect(await screen.findByText('You are back in the draw')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a second tap while busy is ignored', async () => {
    let answer: (v: unknown) => void = () => {};
    h.rpc.mockImplementation(async (fn: string) => {
      if (fn === STATE) return paused;
      if (fn === KEEP) return new Promise((r) => { answer = r; });
      return ok(null);
    });
    go();
    await screen.findByText(GONE);
    tap(); tap();
    expect(calls(KEEP)).toHaveLength(1);
    answer(ok({ ok: true, already_in: false }));
    expect(await screen.findByText('You are back in the draw')).toBeTruthy();
  });
});
