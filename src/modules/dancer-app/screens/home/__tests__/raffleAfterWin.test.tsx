// @vitest-environment jsdom
/** Raffle after a win: the pick-again card, "I can't come" on the card and its page. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { findWin, parseMyWins, parsePickAgain } from '../raffleWinModel';

const auth = vi.hoisted(() => ({ user: { id: 'u1', is_anonymous: false } as { id: string; is_anonymous: boolean } | null, authStatus: 'ready' }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: auth.user, isLoading: false, authStatus: auth.authStatus, retryAuth: vi.fn() }) }));
vi.mock('../../../api/useMyDancerEdit', () => ({ useMyDancerEdit: () => ({ data: { first_name: 'Ana', avatar_url: null } }) }));
const rpc = vi.fn();
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => rpc(...a) }));
vi.mock('canvas-confetti', () => ({ default: () => undefined }));
vi.mock('../../../../tickets/TicketQrCode', () => ({ default: () => <svg /> }));

import HomeRaffleWin, { useHasRaffleWin } from '../homeRaffleWin';
import RaffleCantCome from '../RaffleCantCome';

const NIGHT = { title: 'Tuesday Bachata Social', start_local: '2027-01-05T20:00', venue_name: 'The Salsa Room', poster_url: null };
const locked = (extra: object = {}) => ({ id: 'w1', state: 'locked', occurrence_id: 'n1', qr_token: 'a'.repeat(64), night: NIGHT, can_give_back: true, night_started: false, night_cancelled: false, pick_again: null, ...extra });
const again = (reason: 'cancelled' | 'gave_back', old_night: string) => ({ id: 'w1', state: 'contacted', occurrence_id: null, qr_token: null, night: null, pick_again: { reason, old_night, choose_by: '2027-02-22', pick_path: '/raffle/win/tok?again=1' } });
const wins = (w: object) => ({ data: [w], error: null });

const Where = () => { const l = useLocation(); return <div data-testid="where">{l.pathname}{l.search}</div>; };
const HasWin = () => <i data-testid="has-win">{String(useHasRaffleWin())}</i>;
let client = new QueryClient();
const home = () => render(<QueryClientProvider client={client}><MemoryRouter><Routes><Route path="/" element={<><HomeRaffleWin /><HasWin /></>} /><Route path="*" element={<Where />} /></Routes></MemoryRouter></QueryClientProvider>);
const page = (url = '/dashboard/cant-come?win=w1&night=n1') => render(
  <QueryClientProvider client={client}><MemoryRouter initialEntries={[url]}><Routes><Route path="/dashboard/cant-come" element={<RaffleCantCome />} /><Route path="*" element={<Where />} /></Routes></MemoryRouter></QueryClientProvider>);
const names = () => rpc.mock.calls.map((c) => c[0]);

beforeEach(() => { auth.user = { id: 'u1', is_anonymous: false }; auth.authStatus = 'ready'; rpc.mockReset(); sessionStorage.clear(); client = new QueryClient(); });
afterEach(cleanup);

describe('model', () => {
  it('leaves today\u2019s card when the new fields are missing', () => {
    const old = [{ id: 'w1', state: 'locked', qr_token: 't', night: NIGHT }];
    expect(parseMyWins(old)?.giveBack).toBeUndefined();
    expect(parsePickAgain(old)).toBeNull();
    expect(findWin(old, 'w1')?.canGiveBack).toBeUndefined();
  });
  it('never takes an off-site pick_path', () => {
    for (const pick_path of ['https://evil.test', '//evil.test', '/\\evil.test']) {
      expect(parsePickAgain([{ pick_again: { reason: 'cancelled', old_night: '2026-12-22', choose_by: '2027-02-22', pick_path } }])).toBeNull();
    }
  });
});

describe('Home', () => {
  it('cancelled night: words, one heading, and Choose another event opens the pick path', async () => {
    rpc.mockResolvedValue(wins(again('cancelled', '2026-12-22')));
    home();
    expect((await screen.findByRole('heading')).textContent).toBe('Tuesday 22 December is cancelled');
    expect(screen.getByText('Your free night is safe. Pick another one.')).toBeTruthy();
    expect(screen.getByText('Choose by Monday 22 February')).toBeTruthy();
    // the flag is set in an effect, one render after the heading
    await waitFor(() => expect(screen.getByTestId('has-win').textContent).toBe('true'));
    fireEvent.click(screen.getByText('Choose another event'));
    expect(screen.getByTestId('where').textContent).toBe('/raffle/win/tok?again=1');
  });
  it('gave it back: words', async () => {
    rpc.mockResolvedValue(wins(again('gave_back', '2027-01-05')));
    home();
    expect(await screen.findByText('Pick your new event')).toBeTruthy();
    expect(screen.getByText('You gave back Tuesday 5 January. Your free night is safe.')).toBeTruthy();
  });
  it('ticket: I can\u2019t come goes to the page with the win and night ids', async () => {
    rpc.mockResolvedValue(wins(locked()));
    home();
    expect((await screen.findByTestId('gt-cant-come')).getAttribute('href')).toBe('/dashboard/cant-come?win=w1&night=n1');
  });
  it.each([{ can_give_back: false }, { night_started: true }, { can_give_back: undefined }])('no link when %o', async (extra) => {
    rpc.mockResolvedValue(wins(locked(extra)));
    home();
    await screen.findByTestId('raffle-win-card');
    expect(screen.queryByTestId('gt-cant-come')).toBeNull();
  });
  it('signed out: no card', () => {
    auth.user = null;
    home();
    expect(screen.queryByTestId('raffle-pick-again')).toBeNull();
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('I can\u2019t come page', () => {
  it('asks once and opening it writes nothing', async () => {
    rpc.mockResolvedValue(wins(locked()));
    page();
    expect(await screen.findByText('Can\u2019t make Tuesday 5 January?')).toBeTruthy();
    expect(screen.getByText('Your ticket for Tuesday Bachata Social stops working. You pick another event, still free.')).toBeTruthy();
    expect(names()).toEqual(['raffle_my_wins_v1']);
  });
  it('sends once on a double tap with both ids, then opens the pick list', async () => {
    let release: (v: unknown) => void = () => {};
    rpc.mockImplementation((fn: string) => fn === 'raffle_win_cant_come_v1'
      ? new Promise((r) => { release = r; })
      : Promise.resolve(wins(names().includes('raffle_win_cant_come_v1') ? again('gave_back', '2027-01-05') : locked())));
    page();
    const yes = await screen.findByText('I can\u2019t come');
    fireEvent.click(yes); fireEvent.click(yes);
    expect(rpc.mock.calls.filter((c) => c[0] === 'raffle_win_cant_come_v1')).toEqual([['raffle_win_cant_come_v1', { p_win_id: 'w1', p_occurrence_id: 'n1' }]]);
    await waitFor(() => expect((yes as HTMLButtonElement).disabled).toBe(true));
    await act(async () => release({ data: { status: 'reopened' }, error: null }));
    expect((await screen.findByTestId('where')).textContent).toBe('/raffle/win/tok?again=1');
  });
  it.each([
    ['passed', 'That night has passed'],
    ['checked_in', 'You are already checked in'],
    ['used', 'You already gave a night back'],
    ['not_yours', 'Already claimed'],
  ])('status %s', async (status, words) => {
    rpc.mockImplementation(async (fn: string) => (fn === 'raffle_win_cant_come_v1' ? { data: { status }, error: null } : wins(locked())));
    page();
    fireEvent.click(await screen.findByText('I can\u2019t come'));
    expect(await screen.findByText(words)).toBeTruthy();
  });
  it.each([
    ['given back', { data: { status: 'reopened' }, error: null }],
    ['no answer, so it may have saved', { data: null, error: { message: 'net' } }],
  ])('%s: Home forgets the old ticket, even when its next read fails', async (_n, reply) => {
    let gone = false;
    rpc.mockImplementation(async (fn: string) => {
      if (fn === 'raffle_win_cant_come_v1') { gone = true; return reply; }
      return gone ? { data: null, error: { message: 'net' } } : wins(locked());
    });
    const first = home();
    await screen.findByTestId('raffle-win-qr');
    first.unmount();
    const second = page();
    fireEvent.click(await screen.findByText('I can\u2019t come'));
    if (reply.data) await screen.findByTestId('where');
    else await screen.findByRole('alert');
    second.unmount();
    home();
    expect(await screen.findByTestId('raffle-win-load-failed')).toBeTruthy();
    expect(screen.queryByTestId('raffle-win-qr')).toBeNull();
  });
  it('a reply that is not a wins list is an error here, not "Already claimed"', async () => {
    rpc.mockResolvedValue({ data: { ok: false }, error: null });
    page();
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeTruthy();
  });
  it('status cancelled goes to the dashboard', async () => {
    rpc.mockImplementation(async (fn: string) => (fn === 'raffle_win_cant_come_v1' ? { data: { status: 'cancelled' }, error: null } : wins(locked())));
    page();
    fireEvent.click(await screen.findByText('I can\u2019t come'));
    expect((await screen.findByTestId('where')).textContent).toBe('/app/home');
  });
  it('failed save: message, ticket kept, can try again', async () => {
    rpc.mockImplementation(async (fn: string) => (fn === 'raffle_win_cant_come_v1' ? { data: null, error: { message: 'net' } } : wins(locked())));
    page();
    fireEvent.click(await screen.findByText('I can\u2019t come'));
    expect((await screen.findByRole('alert')).textContent).toBe('We could not check if that saved. Try again.');
    expect((screen.getByText('I can\u2019t come') as HTMLButtonElement).disabled).toBe(false);
  });
  it.each([
    [{ night_started: true }, 'That night has passed'],
    [{ state: 'attended' }, 'You are already checked in'],
    [{ state: 'no_show' }, 'That night has passed'],
    [{ can_give_back: false }, 'You already gave a night back'],
  ])('opens too late: %o', async (extra, words) => {
    rpc.mockResolvedValue(wins(locked(extra)));
    page();
    expect(await screen.findByText(words)).toBeTruthy();
  });
  it.each<[string, object]>([
    ['already given back', again('gave_back', '2027-01-05')],
    ['an old link after a re-pick', locked({ occurrence_id: 'n2' })],
    ['the server has no can_give_back', locked({ can_give_back: undefined })],
  ])('%s: dashboard', async (_n, win) => {
    rpc.mockResolvedValue(wins(win));
    page();
    expect((await screen.findByTestId('where')).textContent).toBe('/app/home');
    expect(names()).toEqual(['raffle_my_wins_v1']);
  });
  it('another account sees the not-yours words', async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    page();
    expect(await screen.findByText('Already claimed')).toBeTruthy();
  });
  it('load error offers Retry', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: 'x' } }).mockResolvedValue(wins(locked()));
    page();
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('I can\u2019t come')).toBeTruthy();
  });
  it('signed out: sign in, then back to the same win and night', async () => {
    auth.user = null;
    page();
    expect((await screen.findByTestId('where')).textContent).toBe(`/auth?mode=signin&returnTo=${encodeURIComponent('/dashboard/cant-come?win=w1&night=n1')}`);
    expect(rpc).not.toHaveBeenCalled();
  });
});
