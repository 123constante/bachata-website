// @vitest-environment jsdom
/** The meet-up card against the contract (docs/handover/party-meetup-contract.md): what is shown, what is sent, what is kept. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Reply = { data: unknown; error: unknown };
const h = vi.hoisted(() => ({ rpc: null as unknown as (fn: string, args: Record<string, unknown>) => Promise<unknown>, calls: [] as [string, Record<string, unknown>][], faces: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: async (fn: string, args: Record<string, unknown>) => { h.calls.push([fn, args]); return h.rpc(fn, args); } }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => ({ functions: { invoke: h.faces } }) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));

import { MeetInChat, MeetUnder } from '../meetHosts';
import { closeJoined, openJoined, parseMeetup } from '../meetUpApi';

const READ = 'get_party_meetup_v1';
const NIGHT = { cityId: 'c-lon', cityName: 'London', date: '2020-01-01' };
const ok = (data: unknown): Reply => ({ data, error: null });
const DOWN: Reply = { data: null, error: { message: 'Failed to fetch' } };
const opt = (id: string, label: string, o = {}) => ({ id, label, count: 0, faces: [], on: false, canReport: false, reported: false, ...o });
const card = (o: Record<string, unknown> = {}) => ({
  ok: true, joined: true, closed: false, paused: false, my_party: null, needs_party: false, my_idea_used: false, my_places_left: 3, blur_pending: false,
  options: [opt('before', 'Meet before'), opt('party', 'Meet at the party'), opt('after', 'After-party', { count: 2, faces: [{ name: 'K', photo: 'data:image/png;base64,x' }] })],
  parties: [{ id: 'p1', name: 'Wild Bachata', venue: null, count: 0, faces: [] }], wheres: [], ...o,
});
const picked = card({ options: [opt('before', 'Meet before'), opt('party', 'Meet at the party'), opt('after', 'After-party', { on: true, count: 3, faces: [{ name: 'Kofi', photo: null }] })] });
const calls = (fn: string) => h.calls.filter(([f]) => f === fn);
const el = (id: string) => screen.findByTestId(id);
let qc: QueryClient;
const show = () => render(<QueryClientProvider client={qc}><MemoryRouter><MeetUnder night={NIGHT} /></MemoryRouter></QueryClientProvider>);

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  h.calls = [];
  h.rpc = async (fn) => ok(fn === READ ? card() : { ok: true, already: false, meetup: picked });
  h.faces.mockReset().mockResolvedValue({ data: { ok: true, made: 1 }, error: null });
  window.sessionStorage.clear();
});
// P996: closing a card takes its Back entry off with history.back(), which lands later. Wait, or the next test reads it as a Back press.
afterEach(async () => { act(() => closeJoined()); cleanup(); await waitFor(() => expect(window.history.state?.daSignupBack).toBeFalsy()); });

describe('parseMeetup', () => {
  it.each([[null], [{}], [{ ok: false, error: 'x' }], [{ ok: true }]])('%j is a failed read, never an empty card', (d) => expect(parseMeetup(d)).toBeNull());
  it('null on / picked are false, and nothing sharp passes before a pick', () => {
    const m = parseMeetup(card({
      options: [opt('after', 'After-party', { on: null, count: 1, faces: [{ name: 'Kofi', photo: 'https://x/kofi.jpg' }] })],
      wheres: [{ id: 'w', option_id: 'after', label: 'After-party', message_id: 'm', picked: null, plan_place_id: null, places: [{ id: 'pl', text: 'Bar', by: 'Kofi', count: 1, faces: [{ name: 'Kofi', photo: 'https://x/k.jpg' }] }] }],
    }))!;
    expect(m.options[0]).toMatchObject({ on: false, faces: [{ name: 'K', photo: null }] });
    expect(m.wheres[0].places[0]).toMatchObject({ by: 'K', faces: [{ name: 'K', photo: null }] });
  });
  it('signed out or not joined: counts only, no faces, no typed ideas', () => {
    const m = parseMeetup(card({ joined: false, options: [opt('after', 'After-party', { count: 2, faces: [{ name: 'K', photo: null }] }), opt('idea:1', 'With Tom')] }))!;
    expect(m.options).toEqual([expect.objectContaining({ id: 'after', count: 2, faces: [] })]);
  });
});

describe('the card', () => {
  it('no number for a count of 0; a double tap sends one pick; the reply replaces the card', async () => {
    show();
    const after = await el('meet-opt-after');
    expect(screen.getByTestId('meet-opt-before').textContent).toBe('Meet before');
    act(() => { after.click(); after.click(); });
    await screen.findByText('Kofi');
    expect(calls('party_meetup_pick_v1')).toEqual([['party_meetup_pick_v1', { p_city_id: 'c-lon', p_party_date: NIGHT.date, p_option: 'after', p_party: null }]]);
    expect(screen.queryByRole('button', { name: /leave/i })).toBeNull();
  });
  it('no answer: the pick is not shown as saved and the error is said', async () => {
    h.rpc = async (fn) => (fn === READ ? ok(card()) : DOWN);
    show();
    fireEvent.click(await el('meet-opt-after'));
    expect((await screen.findByRole('alert')).textContent).toBe('Couldn\u2019t save. Try again.');
    expect(screen.getByTestId('meet-opt-after').getAttribute('aria-pressed')).toBe('false');
  });
  it.each([['no_dancer_profile', 'Finish your profile first.'], ['closed', 'The chat closed at noon.'], ['paused', 'Party chat is switched off for now.'], ['not_joined', 'Join tonight\u2019s chat first.']])('%s says %s', async (error, words) => {
    h.rpc = async (fn) => ok(fn === READ ? card() : { ok: false, error });
    show();
    fireEvent.click(await el('meet-opt-after'));
    expect((await screen.findByRole('alert')).textContent).toBe(words);
  });
  it('a typed idea survives a failed save and a remount, and is emptied once saved', async () => {
    let down = true;
    h.rpc = async (fn) => (fn === READ ? ok(card()) : down ? DOWN : ok({ ok: true, already: false, meetup: card({ my_idea_used: true }) }));
    const a = show();
    fireEvent.click(await el('meet-own'));
    fireEvent.change(await el('meet-own-input'), { target: { value: 'Tacos first' } });
    fireEvent.click(screen.getByTestId('meet-own-add'));
    await screen.findByRole('alert');
    a.unmount();
    show();
    expect(((await el('meet-own-input')) as HTMLInputElement).value).toBe('Tacos first');
    down = false;
    fireEvent.click(screen.getByTestId('meet-own-add'));
    await waitFor(() => expect(screen.queryByTestId('meet-own-input')).toBeNull());
    expect(window.sessionStorage.length).toBe(0);
  });
  it('"Which party?": Back records nothing, a choice sends the party, not sure sends "unsure"', async () => {
    show();
    fireEvent.click(await el('meet-opt-party'));
    fireEvent.click(await el('meet-party-back'));
    // The extra history entry goes again after Back; a tap in the same tick would be closed by it.
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    fireEvent.click(await el('meet-opt-party'));
    expect(calls('party_meetup_pick_v1')).toHaveLength(0);
    fireEvent.click(await el('meet-party-unsure'));
    await waitFor(() => expect(calls('party_meetup_pick_v1')[0]?.[1]).toMatchObject({ p_option: 'party', p_party: 'unsure' }));
  });
  it('needs_party asks again and says why', async () => {
    h.rpc = async () => ok(card({ needs_party: true }));
    show();
    expect((await el('meet-which-party')).textContent).toContain('is no longer listed. Pick again.');
  });
  it('before the read answers: loading; read failed: Try again; function missing: nothing', async () => {
    let answer: (r: Reply) => void = () => {};
    h.rpc = () => new Promise((r) => { answer = r; });
    show();
    await el('meet-loading');
    await act(async () => answer(DOWN));
    h.rpc = async () => ({ data: null, error: { message: 'x', code: 'PGRST202' } });
    fireEvent.click(await el('meet-retry'));
    await waitFor(() => expect(screen.queryByTestId('meet-my-picks')).toBeNull());
  });
  it('a read sent before a save and answered after it is dropped', async () => {
    show();
    const after = await el('meet-opt-after');
    let late: (r: Reply) => void = () => {};
    h.rpc = (fn) => (fn === READ ? new Promise((r) => { late = r; }) : Promise.resolve(ok({ ok: true, already: true, meetup: picked })));
    act(() => { void qc.refetchQueries({ queryKey: ['party-meetup'] }); });
    fireEvent.click(after);
    await screen.findByText('Kofi');
    await act(async () => late(ok(card())));
    expect(screen.getByText('Kofi')).toBeTruthy();
  });
  it('blur_pending asks for faces once, then reads again', async () => {
    h.rpc = async () => ok(card({ blur_pending: true }));
    show();
    await waitFor(() => expect(calls(READ)).toHaveLength(2));
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(h.faces).toHaveBeenCalledTimes(1);
    expect(calls(READ)).toHaveLength(2);
  });
});

describe('the fields a newer reply adds', () => {
  const tiny = { name: 'K', photo: 'data:image/png;base64,x' };
  const gone = { needs_party: true };
  it('"Not sure yet" shows the server\u2019s count and blurred faces', async () => {
    h.rpc = async () => ok(card({ unsure: { count: 9, faces: [tiny, tiny, { name: 'Lee', photo: 'https://x/lee.jpg' }] } }));
    show();
    fireEvent.click(await el('meet-opt-party'));
    const row = await el('meet-party-unsure');
    expect(row.textContent).toContain('9');
    expect(row.querySelectorAll('.veil .pic')).toHaveLength(3);
    expect(row.innerHTML).not.toContain('lee.jpg');
  });
  it('the removed party is named; without the name it is "Your party"', async () => {
    h.rpc = async () => ok(card({ ...gone, my_party_name: 'NYE Ball' }));
    const a = show();
    expect((await el('meet-which-party')).textContent).toContain('NYE Ball is no longer listed. Pick again.');
    a.unmount();
    qc.clear();
    h.rpc = async () => ok(card({ ...gone, my_party_name: null }));
    show();
    expect((await el('meet-which-party')).textContent).toContain('Your party is no longer listed. Pick again.');
  });
  it('an old reply has none of them; not joined gets no faces and no name', () => {
    expect(parseMeetup(card({ wheres: [{ id: 'w', label: 'After-party', places: [] }] }))).toMatchObject({ unsure: null, myPartyName: null, wheres: [{ planMessageId: null }] });
    expect(parseMeetup(card({ joined: false, my_party_name: 'NYE Ball', unsure: { count: 2, faces: [tiny] } }))).toMatchObject({ myPartyName: null, unsure: { count: 2, faces: [] } });
  });
  it('eight sharp faces are drawn, then how many more', async () => {
    const eight = Array.from({ length: 8 }, (_, i) => ({ name: `N${i}`, photo: null }));
    h.rpc = async () => ok(card({ options: [opt('after', 'After-party', { on: true, count: 23, faces: eight })] }));
    show();
    const faces = await el('meet-faces');
    expect(faces.querySelectorAll('.p')).toHaveLength(8);
    expect(faces.textContent).toContain('+15 more');
  });
  it('typing "Meet at the party" opens "Which party?" and saves nothing, also after leaving and coming back', async () => {
    const a = show();
    fireEvent.click(await el('meet-own'));
    fireEvent.change(await el('meet-own-input'), { target: { value: 'meet at the PARTY' } });
    fireEvent.click(screen.getByTestId('meet-own-add'));
    await el('meet-which-party');
    expect(h.calls.filter(([f]) => f !== READ)).toEqual([]);
    expect(window.sessionStorage.length).toBe(0);
    a.unmount();
    show();
    await el('meet-card');
    expect(screen.queryByText(/no longer listed/)).toBeNull();
  });
});

describe('the sheet right after joining', () => {
  const join = async () => { let shown = false; await act(async () => { shown = await openJoined(qc, { ...NIGHT, uid: 'u1', joined: 4, chatId: null }); }); return shown; };
  it('shows once; Not now, then OK, closes it', async () => {
    show();
    expect(await join()).toBe(true);
    expect((await el('meet-joined')).textContent).toContain('4 of 5 in');
    fireEvent.click(await el('meet-skip'));
    expect((await el('meet-after')).textContent).toContain('The card will be in the chat.');
    fireEvent.click(screen.getByTestId('meet-after-ok'));
    await waitFor(() => expect(screen.queryByTestId('meet-joined')).toBeNull(), { timeout: 2000 });
  });
  it('is not shown when the database has no meet-up yet', async () => {
    h.rpc = async () => ({ data: null, error: { message: 'x', code: 'PGRST202' } });
    show();
    expect(await join()).toBe(false);
    expect(screen.queryByTestId('meet-joined')).toBeNull();
  });
});

describe('in the chat', () => {
  it('a Where post: typed links stay words, agreeing sends one call, the plan is shown', async () => {
    const place = { id: 'pl', text: 'https://bit.ly/x', by: 'Tom', count: 3, faces: [], agreed: false, mine: false, reported: false };
    const w = card({ wheres: [{ id: 'w', option_id: 'after', party_id: null, label: 'After-party', message_id: 'm1', picked: true, plan_place_id: 'pl', places: [place] }] });
    h.rpc = async (fn) => ok(fn === 'get_party_chat_sync_v1' ? { ok: true, chat: { city_id: 'c-lon', city_name: 'London', party_date: NIGHT.date } } : fn === READ ? w : { ok: true, already: false, meetup: w });
    const { container } = render(<QueryClientProvider client={qc}><MemoryRouter><MeetInChat chatId="c1">{(p) => <div>{p.pinned}{p.top}{p.posts.map((x) => <div key={x.key}>{x.node('4 of you want After-party. Where?')}</div>)}</div>}</MeetInChat></MemoryRouter></QueryClientProvider>);
    expect((await el('meet-plan')).textContent).toContain('After-party: https://bit.ly/x');
    expect(container.querySelector('a')).toBeNull();
    expect(screen.getByTestId('meet-pick-strip')).toBeTruthy();
    const agree = screen.getByTestId('meet-agree-pl');
    act(() => { agree.click(); agree.click(); });
    await waitFor(() => expect(calls('party_meetup_agree_v1')).toEqual([['party_meetup_agree_v1', { p_place_id: 'pl' }]]));
  });
});
