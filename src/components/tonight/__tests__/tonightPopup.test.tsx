// @vitest-environment jsdom
/** Tonight's dark pop-up: when it opens, what closing and picking do, and what it says in each state. */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Raw = Record<string, unknown>;
const h = vi.hoisted(() => ({
  user: null as { id: string } | null,
  meet: {} as Record<string, unknown>,
  card: null as unknown,
  save: null as unknown as (fn: string, args: Record<string, unknown>) => unknown,
  rpc: vi.fn(),
}));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({ from: () => ({ select: () => ({ in: () => ({ eq: async () => ({ data: [{ id: 'c-lon', name: 'London', slug: 'london-gb' }], error: null }) }) }) }) }),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, isLoading: false }) }));
vi.mock('@/hooks/useProfileCompletion', () => ({ useProfileCompletion: () => ({ status: 'complete', refetch: async () => ({ status: 'complete' }) }) }));

import MeetBoxes from '../MeetBoxes';
// Loaded up front, so "nothing opens" is never just a part that has not arrived.
import '@/modules/dancer-app/screens/meetup/meetHosts';
import { closeJoined } from '@/modules/dancer-app/screens/meetup/meetUpApi';

const DAY = '2027-01-15';
const TINY = 'data:image/png;base64,x';
const mine = (state: string, o: Raw = {}) => ({ state, chat_id: null, other_city: false, ...o });
const meet = (o: Raw = {}) => ({ date: DAY, joined_count: 3, chat_open: false, paused: false, full: false, mine: mine('joined'), partner: { count: 0, me_looking: false, faces: [] }, ...o });
const opt = (id: string, label: string, o: Raw = {}) => ({ id, label, count: 0, faces: [], on: false, ...o });
const sharp = { on: true, count: 2, faces: [{ name: 'You', photo: null }, { name: 'Kofi', photo: null }] };
const AFTER = opt('after', 'After-party', { count: 5, faces: Array.from({ length: 5 }, () => ({ name: 'Kofi', photo: TINY })) });
const card = (o: Raw = {}) => ({
  ok: true, joined: true, closed: false, paused: false, my_party: null, needs_party: false, my_idea_used: false, my_places_left: 3, blur_pending: false,
  options: [opt('before', 'Meet before'), opt('party', 'Meet at the party'), AFTER], parties: [{ id: 'p1', name: 'Wild Bachata', venue: null, count: 0, faces: [] }], wheres: [], ...o,
});
const withOn = (id: string, o: Raw = {}) => card({ options: (card().options as Raw[]).map((x) => (x.id === id ? { ...x, ...sharp } : x)), ...o });
const PICKED = withOn('after');
const good = (data: unknown) => ({ data, error: null });
const DOWN = { data: null, error: { message: 'Failed to fetch' } };
const MISSING = { data: null, error: { message: 'x', code: 'PGRST202' } };

const calls = (fn: string) => h.rpc.mock.calls.filter((c) => c[0] === fn);
const PICK = 'party_meetup_pick_v1';
const saves = () => h.rpc.mock.calls.filter((c) => /^party_meetup_/.test(c[0] as string));
const pop = () => screen.queryByTestId('meet-popup');
const el = (id: string) => screen.findByTestId(id);
const tap = async (id: string) => fireEvent.click(await el(id));
/** Long enough for the reads, the lazy parts and the Back entry to land. */
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 180)); });
const Where = () => <div data-testid="where">{useLocation().pathname}</div>;

let qc: QueryClient;
const visit = (at = '/tonight') => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[at]}>
        <Where />
        <Routes><Route path="/tonight" element={<MeetBoxes citySlug="london-gb" todayKey={DAY} />} /><Route path="*" element={null} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};
const again = (key: string) => act(async () => { await qc.refetchQueries({ queryKey: [key] }); await new Promise((r) => setTimeout(r, 30)); });

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  Object.assign(h, { user: { id: 'u1' }, meet: meet(), card: good(card()), save: () => good({ ok: true, already: false, meetup: PICKED }) });
  h.rpc.mockReset().mockImplementation(async (fn: string, args: Raw) => {
    if (fn === 'get_tonight_meet_v1') return good(h.meet);
    if (fn === 'get_party_week_v1') return good({ ok: true, today: DAY, days: Array.from({ length: 7 }, (_, i) => ({ date: `2027-01-${15 + i}`, state: i ? 'none' : 'open', city_id: 'c-lon', city_name: 'London', chat_id: i ? null : 'chat-1', closes_at: null })) });
    if (fn === 'get_partner_seekers_v1') return good({ allowed: false, rows: [] });
    if (fn === 'get_party_meetup_v1') return h.card;
    return h.save(fn, args);
  });
});
afterEach(async () => { act(() => closeJoined()); cleanup(); await waitFor(() => expect(window.history.state?.daSignupBack).toBeFalsy()); });

describe('opening by itself on a later visit', () => {
  it.each([
    ['joined, nothing picked', {}, card(), true, true],
    ['the picked party was removed', {}, withOn('party', { needs_party: true }), true, true],
    ['another pick beside a removed party', {}, withOn('after', { needs_party: true }), true, true],
    ['picked', {}, PICKED, false, true],
    ['only "not sure yet" picked', {}, withOn('party', { my_party: 'unsure' }), false, true],
    ['switched off', {}, card({ paused: true }), false, false],
    ['the card says not joined', {}, card({ joined: false }), false, false],
    ['the night is over', {}, card({ closed: true }), false, false],
    ['not joined', { mine: mine('none') }, card(), false, false],
    ['left', { mine: mine('left') }, card(), false, false],
    ['banned', { mine: mine('banned') }, card(), false, false],
    ['in another city', { mine: mine('joined', { other_city: true }) }, card(), false, false],
    ['the chat is open', { mine: mine('open', { chat_id: 'chat-1' }) }, card(), false, false],
  ] as [string, Raw, unknown, boolean, boolean][])('%s', async (_n, m, c, opens, button) => {
    h.meet = meet(m);
    h.card = good(c);
    visit();
    await el('tonight-count');
    // In and waiting: the meet-up has been read before anything is said about it.
    if ((h.meet.mine as Raw).state === 'joined' && !(h.meet.mine as Raw).other_city) await waitFor(() => expect(calls('get_party_meetup_v1').length).toBeGreaterThan(0));
    if (button) await waitFor(() => expect(document.querySelector('[data-testid="meet-ask"]')).toBeTruthy());
    if (opens) await el('meet-popup');
    await settle();
    expect(Boolean(pop())).toBe(opens);
    expect(Boolean(screen.queryByTestId('meet-ask'))).toBe(button);
    expect(saves()).toHaveLength(0);
  });
  it.each([['not in the database', MISSING, false], ['the read failed', DOWN, true]])('%s: nothing opens', async (_n, reply, button) => {
    h.card = reply;
    visit();
    await waitFor(() => expect(calls('get_party_meetup_v1').length).toBeGreaterThan(0));
    if (button) await el('meet-ask');
    await settle();
    expect(pop()).toBeNull();
    expect(Boolean(screen.queryByTestId('meet-ask'))).toBe(button);
  });
  it('signed out: no pop-up, no button, and the meet-up is not read', async () => {
    h.user = null;
    h.meet = meet({ mine: mine('none') });
    visit();
    await el('tonight-join');
    await settle();
    expect(pop()).toBeNull();
    expect(calls('get_party_meetup_v1')).toHaveLength(0);
  });
  it('a link to See who goes first, and closing that does not open the pop-up', async () => {
    visit('/tonight?see=who');
    fireEvent.click(await screen.findByRole('button', { name: /close|back/i }));
    await settle();
    expect(pop()).toBeNull();
    await tap('meet-ask');
    expect(await el('meet-popup')).toBeTruthy();
  });
});

describe('right after joining', () => {
  const join = async (after: Raw) => {
    h.meet = meet({ joined_count: 2, mine: mine('none') });
    h.save = () => { h.meet = meet(after); return good({ ok: true }); };
    visit();
    await tap('tonight-join');
  };
  it('under five: the dark pop-up, once, and not the cream sheet; it stays closed', async () => {
    await join({});
    await el('meet-popup');
    expect(document.querySelectorAll('.pmu, .pmu-sheet')).toHaveLength(0);
    await tap('meet-popup-close');
    await settle();
    await again('tonight-meet');
    expect(pop()).toBeNull();
  });
  it('under five with no signal for the card: the pop-up says so, and Try again loads it', async () => {
    h.card = DOWN;
    await join({});
    await el('meet-failed');
    h.card = good(card());
    await tap('meet-retry');
    expect(await el('meet-opt-after')).toBeTruthy();
  });
  it('the fifth: the cream sheet as before, and no dark pop-up', async () => {
    await join({ joined_count: 5, chat_open: true, mine: mine('open', { chat_id: 'chat-1' }) });
    await waitFor(() => expect(document.querySelectorAll('.pmu-sheet')).toHaveLength(1));
    expect(pop()).toBeNull();
  });
});

describe('closing', () => {
  it.each([
    ['the cross', () => fireEvent.click(screen.getByTestId('meet-popup-close'))],
    ['Escape', () => fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })],
    ['the shade', () => { const s = document.querySelector('.tnp-shade') as Element; fireEvent.pointerDown(s, { button: 0 }); fireEvent.click(s); }],
    ['phone Back', () => window.history.back()],
  ])('%s closes it, saves nothing, and the button opens it again', async (_n, close) => {
    visit();
    await el('meet-popup');
    await settle();
    act(() => { close(); });
    await waitFor(() => expect(pop()).toBeNull());
    await settle();
    await again('party-meetup');
    expect(pop()).toBeNull();
    expect(saves()).toHaveLength(0);
    expect(screen.getByTestId('where').textContent).toBe('/tonight');
    await tap('meet-ask');
    expect(await el('meet-popup')).toBeTruthy();
  });
  it('Back from "Which party?" goes to the choices first, and records nothing', async () => {
    visit();
    await tap('meet-opt-party');
    await el('meet-which-party');
    act(() => window.history.back());
    await el('meet-opt-party');
    expect(pop()).toBeTruthy();
    expect(saves()).toHaveLength(0);
  });
  it('a new visit opens it again while nothing is picked', async () => {
    const first = visit();
    await tap('meet-popup-close');
    await settle();
    first.unmount();
    visit();
    expect(await el('meet-popup')).toBeTruthy();
  });
});

describe('picking', () => {
  it('blurred before, sharp with names after; a second tap sends nothing; a picked one cannot be undone', async () => {
    let answer: (r: unknown) => void = () => {};
    h.save = () => new Promise((r) => { answer = r; });
    visit();
    const after = await el('meet-opt-after');
    expect(pop()!.querySelectorAll('.veil .pic')).toHaveLength(3);
    expect(pop()!.textContent).not.toContain('Kofi');
    expect((screen.getByTestId('meet-done') as HTMLButtonElement).disabled).toBe(true);
    act(() => { after.click(); after.click(); });
    await settle();
    act(() => { after.click(); });
    await act(async () => answer(good({ ok: true, already: false, meetup: PICKED })));
    expect(await screen.findByText('Kofi')).toBeTruthy();
    const on = screen.getByTestId('meet-opt-after') as HTMLButtonElement;
    expect(on.disabled).toBe(true);
    act(() => on.click());
    await settle();
    expect(calls(PICK)).toEqual([[PICK, { p_city_id: 'c-lon', p_party_date: DAY, p_option: 'after', p_party: null }]]);
    expect(screen.queryByTestId('meet-change-after')).toBeNull();
    expect(pop()).toBeTruthy();
    await tap('meet-done');
    await waitFor(() => expect(pop()).toBeNull());
    expect(screen.getByTestId('meet-mine').textContent).toBe('You picked: After-party');
  });
  it.each([
    ['not sure yet', withOn('party', { my_party: 'unsure' }), true],
    ['a listed party', withOn('party', { my_party: 'p1' }), false],
  ])('"Change party" with %s', async (_n, c, can) => {
    h.card = good(c);
    visit();
    await tap('meet-ask');
    await el('meet-opt-party');
    expect(Boolean(screen.queryByTestId('meet-change-party'))).toBe(can);
    expect((screen.getByTestId('meet-opt-party') as HTMLButtonElement).disabled).toBe(!can);
  });
  it('a removed party is asked again; going back shows it as not picked', async () => {
    h.card = good(withOn('party', { needs_party: true, my_party_name: 'Salsa Boat' }));
    visit();
    expect((await el('meet-which-party')).textContent).toContain('Salsa Boat is no longer listed. Pick again.');
    await tap('meet-party-back');
    expect((await el('meet-opt-party')).getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByTestId('meet-next')).toBeNull();
  });
  it('a typed idea is kept when the save fails, also after a new visit', async () => {
    h.save = () => DOWN;
    const first = visit();
    await tap('meet-own');
    fireEvent.change(await el('meet-own-input'), { target: { value: 'Tacos first' } });
    await tap('meet-own-add');
    expect((await screen.findByRole('alert')).textContent).toBe('Couldn\u2019t save. Try again.');
    expect((screen.getByTestId('meet-own-input') as HTMLInputElement).value).toBe('Tacos first');
    first.unmount();
    visit();
    expect(((await el('meet-own-input')) as HTMLInputElement).value).toBe('Tacos first');
  });
});

describe('"What happens next"', () => {
  it.each([[1, '4 more people and the chat opens.'], [3, '2 more people and the chat opens.'], [4, '1 more person and the chat opens.'], [5, null]])('%i joined: %s', async (joined, words) => {
    h.meet = meet({ joined_count: joined });
    h.card = good(PICKED);
    visit();
    await tap('meet-ask');
    await el('meet-opt-after');
    if (words) expect(screen.getByTestId('meet-next').textContent).toContain(words);
    else expect(screen.queryByTestId('meet-next')).toBeNull();
  });
  it('is not there before a pick', async () => {
    visit();
    await el('meet-opt-after');
    expect(screen.queryByTestId('meet-next')).toBeNull();
  });
  it('the chat opens while it is up: it stays, says so, and the one button goes there', async () => {
    h.card = good(PICKED);
    visit();
    await tap('meet-ask');
    await el('meet-next');
    h.meet = meet({ joined_count: 5, chat_open: true, mine: mine('open', { chat_id: 'chat-1' }) });
    await again('tonight-meet');
    await waitFor(() => expect(pop()!.textContent).toContain('The chat is open.'));
    expect(screen.queryByTestId('meet-next')).toBeNull();
    expect(screen.queryByTestId('meet-done')).toBeNull();
    await tap('meet-popup-open-chat');
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/app/party-chat/chat-1'));
  });
});

describe('while it is up', () => {
  it.each([
    ['switched off', card({ paused: true }), 'Party chat is switched off for now.'],
    ['removed', card({ joined: false }), 'Join tonight\u2019s chat first.'],
    ['closed', withOn('after', { closed: true }), 'This chat is closed.'],
  ])('%s: says so and nothing can be picked', async (_n, c, words) => {
    visit();
    await el('meet-opt-after');
    h.card = good(c);
    await again('party-meetup');
    await waitFor(() => expect(pop()!.textContent).toContain(words));
    expect(pop()!.querySelectorAll('.b:not(:disabled)')).toHaveLength(0);
  });
  it('before the read answers: three empty rounds', async () => {
    h.card = DOWN;
    visit();
    await tap('meet-ask');
    await el('meet-failed');
    let answer: (r: unknown) => void = () => {};
    h.card = new Promise((r) => { answer = r; });
    await act(async () => { void qc.resetQueries({ queryKey: ['party-meetup'] }); });
    expect((await el('meet-loading')).querySelectorAll('.w')).toHaveLength(3);
    await act(async () => answer(good(card())));
    expect(await el('meet-opt-after')).toBeTruthy();
  });
});
