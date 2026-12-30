// @vitest-environment jsdom
/** /raffle/gift/:token, the friend's side. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import RaffleGift from '../RaffleGift';

const h = vi.hoisted(() => ({ rpc: vi.fn(), user: null as { id: string; is_anonymous: boolean } | null }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, isLoading: false, authStatus: 'ready', retryAuth: vi.fn() }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => h.rpc(...a) }));

const ok = (data: unknown) => ({ data, error: null });
const down = { data: null, error: { message: 'net' } };
const no = (reason: string) => ok({ ok: false, reason });
let offers: unknown[] = [];
let accepts: unknown[] = [];
const Where = () => { const l = useLocation(); return <i data-testid="where">{l.pathname}{l.search}</i>; };
const at = () => screen.getByTestId('where').textContent;
const go = () => render(<MemoryRouter initialEntries={['/raffle/gift/11111111-1111-4111-8111-111111111111']}><Where /><Routes><Route path="/raffle/gift/:token" element={<RaffleGift />} /><Route path="*" element={null} /></Routes></MemoryRouter>);
const accepted = () => h.rpc.mock.calls.filter((c) => c[0] === 'raffle_give_accept_v1').map((c) => c[1]);
const tap = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }));
const next = (q: unknown[]) => (q.length > 1 ? q.shift() : q[0]);

beforeEach(() => {
  h.user = { id: 'f1', is_anonymous: false }; h.rpc.mockReset(); sessionStorage.clear();
  offers = [ok({ state: 'open', from_first_name: 'Sam' })];
  accepts = [ok({ ok: true, win_token: 'w9' })];
  h.rpc.mockImplementation(async (fn: string) => next(fn === 'raffle_give_offer_v1' ? offers : accepts));
});
afterEach(cleanup);

describe('friend link', () => {
  it('signed out: reads the offer with three steps, writes nothing; the tap signs in and finishes on return, once', async () => {
    h.user = null;
    go();
    expect(await screen.findByText('Sam gave you a free night')).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    await tap('Get my free night');
    expect(at()).toBe(`/auth?mode=signin&returnTo=${encodeURIComponent('/raffle/gift/11111111-1111-4111-8111-111111111111')}`);
    expect(accepted()).toEqual([]);
    cleanup(); h.user = { id: 'f1', is_anonymous: false }; go();
    await waitFor(() => expect(at()).toBe('/raffle/win/w9'));
    expect(accepted()).toEqual([{ p_token: '11111111-1111-4111-8111-111111111111', p_phone: null }]);
    expect(sessionStorage.length).toBe(0);
  });
  it('signed in: opening accepts nothing; a double tap accepts once', async () => {
    go();
    const b = await screen.findByRole('button', { name: 'Get my free night' });
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    expect(accepted()).toEqual([]);
    fireEvent.click(b); fireEvent.click(b);
    await waitFor(() => expect(at()).toBe('/raffle/win/w9'));
    expect(accepted()).toHaveLength(1);
  });
  it('a guest (anonymous) session counts as signed out', async () => {
    h.user = { id: 'x', is_anonymous: true };
    go();
    await tap('Get my free night');
    expect(at()).toMatch(/^\/auth/);
  });
  it('a damaged link is a dead link, not a retry, and the server is not asked', async () => {
    render(<MemoryRouter initialEntries={['/raffle/gift/damaged']}><Routes><Route path="/raffle/gift/:token" element={<RaffleGift />} /></Routes></MemoryRouter>);
    expect(await screen.findByText('This link was cancelled')).toBeTruthy();
    expect(screen.queryByText('Retry')).toBeNull();
    expect(h.rpc).not.toHaveBeenCalled();
  });

  it('No thanks goes home', async () => {
    go();
    await tap('No thanks');
    expect(at()).toBe('/');
  });
  it('needs a number: a bad number and no signal both keep what was typed', async () => {
    accepts = [no('need_phone'), no('bad_phone'), down, ok({ ok: true, win_token: 'w9' })];
    go();
    await tap('Get my free night');
    const box = () => screen.getByLabelText('Phone number') as HTMLInputElement;
    await screen.findByLabelText('Phone number');
    expect((screen.getByRole('button', { name: 'Continue' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(box(), { target: { value: ' 07700 900123 ' } });
    await tap('Continue');
    expect((await screen.findByRole('alert')).textContent).toMatch(/does not look right/);
    expect(box().value).toBe(' 07700 900123 ');
    await tap('Continue');
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('That did not work. Try again.'));
    expect(box().value).toBe(' 07700 900123 ');
    await tap('Continue');
    await waitFor(() => expect(at()).toBe('/raffle/win/w9'));
    expect(accepted().map((a) => a.p_phone)).toEqual([null, '07700 900123', '07700 900123', '07700 900123']);
  });
  const DEAD: [string, string][] = [
    ['used', 'Someone else got it first'], ['cancelled', 'This link was cancelled'], ['not_found', 'This link was cancelled'], ['expired', 'This link has ended'],
    ['own', 'This is your own link'], ['has_win', 'You already have a free night'], ['none', 'No free nights for you here'],
  ];
  it.each(DEAD)('offer is %s', async (state, words) => {
    offers = [ok({ state, from_first_name: null })]; accepts = [no('used')];
    go();
    expect(await screen.findByText(words)).toBeTruthy();
    await tap('Go to the home page');
    expect(at()).toBe('/');
  });
  it.each(DEAD)('accept answers %s', async (reason, words) => {
    accepts = [no(reason)];
    go();
    await tap('Get my free night');
    expect(await screen.findByText(words)).toBeTruthy();
  });
  it('the friend who accepted opens the link again: their own free night', async () => {
    offers = [ok({ state: 'used', from_first_name: 'Sam' })];
    go();
    await waitFor(() => expect(at()).toBe('/raffle/win/w9'));
  });
  it('used, but whose is not known (no signal): Retry, never "someone else"', async () => {
    offers = [ok({ state: 'used', from_first_name: 'Sam' })]; accepts = [down, ok({ ok: true, win_token: 'w9' })];
    go();
    await tap('Retry');
    await waitFor(() => expect(at()).toBe('/raffle/win/w9'));
  });
  it.each(['No thanks', 'old'])('a tap before sign-in that was dropped (%s) accepts nothing later', async (how) => {
    h.user = null;
    go();
    await tap('Get my free night');
    cleanup(); go();
    if (how === 'No thanks') await tap('No thanks');
    else sessionStorage.setItem('raffle_gift_tapped', `${Date.now() - 31 * 60_000} 11111111-1111-4111-8111-111111111111`);
    cleanup(); h.user = { id: 'f1', is_anonymous: false }; go();
    await screen.findByText('Get my free night');
    await new Promise((r) => setTimeout(r, 20));
    expect(accepted()).toEqual([]);
  });
  it('no signal: Retry works, and a failed accept keeps the button', async () => {
    offers = [down, ok({ state: 'open', from_first_name: null })]; accepts = [down, ok({ ok: true, win_token: 'w9' })];
    go();
    await tap('Retry');
    expect(await screen.findByText('A friend gave you a free night')).toBeTruthy();
    await tap('Get my free night');
    expect((await screen.findByRole('alert')).textContent).toBe('That did not work. Try again.');
    await tap('Get my free night');
    await waitFor(() => expect(at()).toBe('/raffle/win/w9'));
  });
});
