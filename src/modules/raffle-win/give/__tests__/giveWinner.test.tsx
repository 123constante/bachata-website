// @vitest-environment jsdom
/** Give a free night to a friend, the winner's side: claim gate, You won, pick, I can't come, send, waiting, gone. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

const h = vi.hoisted(() => ({ rpc: vi.fn(), user: null as { id: string; is_anonymous: boolean } | null }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, isLoading: false, authStatus: 'ready', retryAuth: vi.fn() }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: (...a: unknown[]) => h.rpc(...a) }));
vi.mock('@/modules/dancer-app/api/useMyDancerEdit', () => ({ useMyDancerEdit: () => ({ data: { first_name: 'Sam', avatar_url: null } }) }));
vi.mock('@/modules/tickets/TicketQrCode', () => ({ default: () => <svg /> }));
vi.mock('canvas-confetti', () => ({ default: () => undefined }));

import RaffleWin from '@/pages/RaffleWin';
import HomeRaffleWin from '@/modules/dancer-app/screens/home/homeRaffleWin';
import RaffleCantCome from '@/modules/dancer-app/screens/home/RaffleCantCome';

const LINK = 'https://bachatacalendar.co.uk/raffle/gift/g1';
const NIGHT = { occurrence_id: 'n1', title: 'Sensual Sundays', start_local: '2099-01-18T18:00', venue_name: 'Tropicana', poster_url: null };
const contacted = (x: object = {}) => ({ id: 'w1', state: 'contacted', occurrence_id: null, qr_token: null, night: null, can_give: true, give_token: null, given_to_first_name: null, gifted: false, ...x });
const locked = (x: object = {}) => ({ ...contacted(), state: 'locked', occurrence_id: 'n1', qr_token: 'q'.repeat(64), night: NIGHT, can_give_back: true, night_started: false, night_cancelled: false, pick_again: null, ...x });
const ok = (data: unknown) => ({ data, error: null });
const down = { data: null, error: { message: 'net' } };
const claimOf = (win: object) => ok({ ok: true, win, open_nights: [{ ...NIGHT, public_event_id: null }], first_name: 'Sam' });

type Answer = unknown | (() => unknown);
let map: Record<string, Answer> = {};
const setWin = (win: object) => { map.raffle_my_wins_v1 = ok({ ok: true, wins: [win] }); map.raffle_win_claim_link_v1 = claimOf(win); };
const calls = (fn: string) => h.rpc.mock.calls.filter((c) => c[0] === fn);
const Where = () => { const l = useLocation(); return <i data-testid="where">{l.pathname}{l.search}</i>; };
const at = () => screen.getByTestId('where').textContent;
const go = (url: string) => render(
  <QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[url]}><Where /><Routes>
    <Route path="/raffle/win/:token" element={<RaffleWin />} />
    <Route path="/dashboard/cant-come" element={<RaffleCantCome />} />
    <Route path="/app/home" element={<HomeRaffleWin />} />
    <Route path="*" element={null} />
  </Routes></MemoryRouter></QueryClientProvider>);
const tap = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }));
const SEND = '/dashboard/cant-come?win=w1&night=n1&give=1';
const copy = vi.fn();

beforeEach(() => {
  h.user = { id: 'u1', is_anonymous: false };
  h.rpc.mockReset(); copy.mockReset().mockResolvedValue(undefined);
  sessionStorage.clear(); localStorage.clear();
  map = { raffle_give_link_make_v1: ok({ ok: true, token: 'g1' }), raffle_give_link_cancel_v1: ok({ ok: true }), raffle_give_offer_v1: ok({ state: 'not_found' }) };
  h.rpc.mockImplementation(async (fn: string) => { const v = map[fn]; return typeof v === 'function' ? v() : v ?? { data: null, error: { message: 'no function' } }; });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: copy } });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('claim gate, signed out', () => {
  beforeEach(() => { h.user = null; });
  it('the server has no friend links yet: today\u2019s gate', async () => {
    delete map.raffle_give_offer_v1;
    go('/raffle/win/tok');
    expect(await screen.findByText('Sign in to claim')).toBeTruthy();
    expect(screen.queryByText('Give it to a friend')).toBeNull();
  });
  it('a stalled answer never hides the sign-in button', async () => {
    map.raffle_give_offer_v1 = () => new Promise(() => {});
    go('/raffle/win/tok');
    expect(await screen.findByText('Sign in to claim', undefined, { timeout: 4000 })).toBeTruthy();
  });
  it('Claim my free night signs in and comes back to the link', async () => {
    go('/raffle/win/tok');
    const a = await screen.findByRole('link', { name: 'Claim my free night' });
    expect(a.getAttribute('href')).toBe(`/auth?returnTo=${encodeURIComponent('/raffle/win/tok')}`);
    fireEvent.click(a);
    expect(sessionStorage.getItem('raffle_win_from_auth')).toBe('1');
  });
  it('Give it to a friend signs in and comes back to the send page', async () => {
    go('/raffle/win/tok');
    await tap('Give it to a friend');
    expect(at()).toBe(`/auth?returnTo=${encodeURIComponent('/raffle/win/tok?give=1')}`);
  });
});

describe('before a night is picked', () => {
  it.each([['the old server', { can_give: undefined }], ['a gifted win', { gifted: true }], ['the server says no', { can_give: false }]])('%s: today\u2019s screens, also at ?give=1', async (_n, x) => {
    setWin(contacted(x));
    go('/raffle/win/tok?give=1');
    fireEvent.click(await screen.findByRole('button', { name: 'Choose my night' }));
    await screen.findByText('Lock this night');
    expect(screen.queryByText(/Give it to a friend/)).toBeNull();
  });
  it('back from sign-in at ?give=1: the send page, and Keep my night goes back to You won', async () => {
    setWin(contacted());
    go('/raffle/win/tok?give=1');
    expect(await screen.findByText(/Until then, it is still yours/)).toBeTruthy();
    expect(calls('raffle_give_link_make_v1')).toHaveLength(0); // opening makes nothing
    await tap('Keep my night');
    expect(await screen.findByText('You won!')).toBeTruthy();
    expect(at()).toBe('/raffle/win/tok');
  });
  it('You won and the pick list both reach the send page', async () => {
    setWin(contacted());
    go('/raffle/win/tok');
    await tap('Can\u2019t go? Give it to a friend');
    await tap('Keep my night');
    await tap('Choose my night');
    await screen.findByText('Lock this night');
    await tap('Can\u2019t use it? Give it to a friend');
    expect(await screen.findByText('Send on WhatsApp')).toBeTruthy();
    await tap('Keep my night');
    expect(await screen.findByText('Lock this night')).toBeTruthy(); // back on the list, not at the start
  });
  it('link out: the band shows here and on Home; cancel brings the friend button back', async () => {
    setWin(contacted({ give_token: 'g1' }));
    go('/raffle/win/tok');
    expect(await screen.findByTestId('give-waiting')).toBeTruthy();
    expect(screen.queryByText(/Can.t go\? Give it/)).toBeNull();
    setWin(contacted());
    await tap('Cancel and keep my night');
    expect(await screen.findByText('Cancelled. Your night is still yours.')).toBeTruthy();
    expect(await screen.findByText(/Can.t go\? Give it/)).toBeTruthy();
    cleanup(); setWin(contacted({ give_token: 'g1' })); go('/app/home');
    await tap('Send the link again');
    expect(at()).toBe('/dashboard/cant-come?win=w1&give=1');
    expect(await screen.findByText('Send on WhatsApp')).toBeTruthy();
  });
  it('a friend has it: the win link says so, and no ticket is claimed to have stopped', async () => {
    setWin(contacted({ state: 'cancelled', can_give: false, given_to_first_name: 'Alex' }));
    go('/raffle/win/tok');
    expect(await screen.findByText('Alex has your free night')).toBeTruthy();
    expect(screen.queryByText(/has stopped working/)).toBeNull();
    await tap('Go to my dashboard');
    expect(at()).toBe('/app/home');
  });
  it('a picked night without ?give=1 still goes to the dashboard', async () => {
    setWin(locked());
    go('/raffle/win/tok');
    await waitFor(() => expect(at()).toBe('/app/home'));
  });
});

describe('I can\u2019t come', () => {
  const PAGE = '/dashboard/cant-come?win=w1&night=n1';
  it('offers a friend first; Give goes to the send page, Keep goes home', async () => {
    setWin(locked());
    go(PAGE);
    expect(await screen.findByText("Can't make Sunday 18 January?")).toBeTruthy();
    await tap('Give it to a friend');
    expect(at()).toBe(SEND);
    expect(await screen.findByText(/Until then, Sunday 18 January is still yours/)).toBeTruthy();
    cleanup(); go(PAGE);
    await tap('Keep my event');
    expect(at()).toBe('/app/home');
  });
  it('Pick another event for me gives the night back as today', async () => {
    setWin(locked());
    map.raffle_win_cant_come_v1 = () => { setWin(contacted({ pick_again: { reason: 'gave_back', old_night: '2099-01-18', choose_by: '2099-02-01', pick_path: '/raffle/win/tok?again=1' } })); return ok({ status: 'reopened' }); };
    go(PAGE);
    await tap('Pick another event for me');
    await waitFor(() => expect(at()).toBe('/raffle/win/tok?again=1'));
    expect(calls('raffle_win_cant_come_v1')[0][1]).toEqual({ p_win_id: 'w1', p_occurrence_id: 'n1' });
  });
  it('given back once already: a friend can still have it, another event is not offered', async () => {
    setWin(locked({ can_give_back: false }));
    go('/app/home');
    fireEvent.click(await screen.findByTestId('gt-cant-come'));
    expect(await screen.findByRole('button', { name: 'Give it to a friend' })).toBeTruthy();
    expect(screen.queryByText('Pick another event for me')).toBeNull();
  });
  it.each([['old server', { can_give: undefined }], ['gifted', { gifted: true }]])('%s: today\u2019s page, also at &give=1', async (_n, x) => {
    setWin(locked(x));
    go(SEND);
    expect(await screen.findByRole('button', { name: 'I can\u2019t come' })).toBeTruthy();
    expect(screen.queryByText('Give it to a friend')).toBeNull();
  });
  it.each([['started', { night_started: true, can_give_back: false }, 'That night has passed'], ['scanned', { state: 'attended', qr_token: null }, 'You are already checked in']])('%s: nothing to give', async (_n, x, words) => {
    setWin(locked(x));
    go(SEND);
    expect(await screen.findByText(words)).toBeTruthy();
  });
});

describe('sending the link', () => {
  beforeEach(() => setWin(locked()));
  it('WhatsApp: the words and the link, then the dashboard', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue({} as Window);
    go(SEND);
    await tap('Send on WhatsApp');
    await waitFor(() => expect(at()).toBe('/app/home'));
    expect(decodeURIComponent(String(open.mock.calls[0][0]))).toBe(`https://wa.me/?text=I can't go to my free bachata night. It's yours if you want it:\n${LINK}`);
    expect(calls('raffle_give_link_make_v1')).toEqual([['raffle_give_link_make_v1', { p_win_id: 'w1' }]]);
  });
  it('Copy: the link is copied and Home says so once, with the band under the ticket', async () => {
    go(SEND);
    await screen.findByText('Copy the link');
    setWin(locked({ give_token: 'g1' }));
    await tap('Copy the link');
    expect(await screen.findByText('Link copied')).toBeTruthy();
    expect(copy).toHaveBeenCalledWith(LINK);
    const band = await screen.findByTestId('give-waiting');
    expect(band.compareDocumentPosition(screen.getByTestId('raffle-win-card')) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
    expect(screen.queryByTestId('gt-cant-come')).toBeNull();
    cleanup(); go('/app/home');
    await screen.findByTestId('raffle-win-card');
    expect(screen.queryByText('Link copied')).toBeNull();
  });
  it('the phone will not copy: the link is shown to copy by hand', async () => {
    copy.mockRejectedValue(new Error('no'));
    go(SEND);
    await tap('Copy the link');
    expect((await screen.findByRole('alert')).textContent).toBe(`Copy this link: ${LINK}`);
  });
  it('left while the link is being made: WhatsApp never opens and nobody is moved', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue({} as Window);
    setWin(contacted());
    let answer: (v: unknown) => void = () => {};
    map.raffle_give_link_make_v1 = () => new Promise((r) => { answer = r; });
    go('/raffle/win/tok?give=1');
    await tap('Send on WhatsApp');
    await tap('Keep my night');
    answer(ok({ ok: true, token: 'g1' }));
    await screen.findByText('You won!');
    await new Promise((r) => setTimeout(r, 20));
    expect(open).not.toHaveBeenCalled();
    expect(at()).toBe('/raffle/win/tok');
  });
  it.each([['/dashboard/cant-come', SEND], ['/raffle/win', '/raffle/win/tok?give=1']])('%s: a friend took it meanwhile, the page says who', async (_n, url) => {
    go(url);
    await screen.findByText('Send on WhatsApp');
    map.raffle_give_link_make_v1 = ok({ ok: false, reason: 'none' });
    setWin(locked({ state: 'cancelled', qr_token: null, can_give: false, given_to_first_name: 'Alex' }));
    await tap('Send on WhatsApp');
    expect(await screen.findByText('Alex has your free night')).toBeTruthy();
  });
  it('no signal: the band, then a retry works; a double tap asks once', async () => {
    map.raffle_give_link_make_v1 = down;
    go(SEND);
    await tap('Copy the link');
    expect((await screen.findByRole('alert')).textContent).toBe('We could not make the link. Your ticket still works. Try again.');
    expect(copy).not.toHaveBeenCalled();
    map.raffle_give_link_make_v1 = ok({ ok: true, token: 'g1' });
    const b = screen.getByRole('button', { name: 'Copy the link' });
    fireEvent.click(b); fireEvent.click(b);
    await waitFor(() => expect(at()).toBe('/app/home'));
    expect(calls('raffle_give_link_make_v1')).toHaveLength(2);
  });
});

describe('Home while the link is out, and after', () => {
  it('cancel: the band goes, the words show, I can\u2019t come is back', async () => {
    setWin(locked({ give_token: 'g1' }));
    go('/app/home');
    await screen.findByTestId('give-waiting');
    setWin(locked());
    await tap('Cancel and keep my night');
    expect(await screen.findByText('Cancelled. Your night is still yours.')).toBeTruthy();
    expect(await screen.findByTestId('gt-cant-come')).toBeTruthy();
    expect(screen.queryByTestId('give-waiting')).toBeNull();
  });
  it('cancel fails: says so and keeps the buttons; too late: shows who has it', async () => {
    setWin(locked({ give_token: 'g1' }));
    map.raffle_give_link_cancel_v1 = down;
    go('/app/home');
    await tap('Cancel and keep my night');
    expect((await screen.findByRole('alert')).textContent).toBe('That did not work. Try again.');
    map.raffle_give_link_cancel_v1 = ok({ ok: false, reason: 'already_taken' });
    setWin(locked({ state: 'cancelled', qr_token: null, can_give: false, given_to_first_name: 'Alex' }));
    await tap('Cancel and keep my night');
    expect(await screen.findByText('Alex has your free night')).toBeTruthy();
    expect(screen.getByText('Your ticket for Sunday 18 January has stopped working.')).toBeTruthy();
    expect(screen.queryByTestId('raffle-win-qr')).toBeNull();
    await tap('Go to my dashboard');
    expect(screen.queryByText('Alex has your free night')).toBeNull();
    cleanup(); go('/app/home');
    await waitFor(() => expect(calls('raffle_my_wins_v1').length).toBeGreaterThan(2));
    expect(screen.queryByText('Alex has your free night')).toBeNull();
  });
  it('the friend accepts while the tab sleeps: coming back kills the ticket', async () => {
    setWin(locked({ give_token: 'g1' }));
    go('/app/home');
    await screen.findByTestId('give-waiting');
    setWin(locked({ state: 'cancelled', qr_token: null, given_to_first_name: 'Alex' }));
    fireEvent(document, new Event('visibilitychange'));
    expect(await screen.findByText('Alex has your free night')).toBeTruthy();
    expect(screen.queryByTestId('raffle-win-qr')).toBeNull();
  });
  it('gave one away and won again: both show, the new ticket still works', async () => {
    map.raffle_my_wins_v1 = ok({ ok: true, wins: [locked({ id: 'w2' }), locked({ state: 'cancelled', qr_token: null, given_to_first_name: 'Alex' })] });
    go('/app/home');
    expect(await screen.findByText('Alex has your free night')).toBeTruthy();
    expect(screen.getByTestId('raffle-win-qr')).toBeTruthy();
  });
  it.each([
    ['given away, the night is over', { state: 'cancelled', given_to_first_name: 'Alex', night: { ...NIGHT, start_local: '2020-01-05T18:00' } }],
    ['link still set after a no-show', { state: 'no_show', give_token: 'g1' }],
    ['link still set after the night began', { night_started: true, give_token: 'g1' }],
    ['link still set after the night was cancelled', { night_cancelled: true, give_token: 'g1' }],
  ])('%s: nothing extra', async (_n, x) => {
    setWin(locked(x));
    go('/app/home');
    await waitFor(() => expect(calls('raffle_my_wins_v1')).toHaveLength(1));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByTestId('give-news')).toBeNull();
  });
});
