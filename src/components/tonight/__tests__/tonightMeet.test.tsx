// @vitest-environment jsdom
/** Tonight's two boxes: every state, one send per tap, and the tap remembered across sign-in. */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { writeMyDancerEdit } from '@/modules/dancer-app/api/useMyDancerEdit';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  user: null as { id: string; is_anonymous?: boolean } | null,
  status: 'complete',
  meet: {} as Record<string, unknown>,
  seekers: {} as Record<string, unknown>,
  week: null as unknown,
  join: [] as unknown[],
  leave: { ok: true } as unknown,
  card: null as unknown,
  rpc: vi.fn(),
  finish: vi.fn(),
  view: vi.fn(),
  popup: false,
}));

vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: h.rpc }));
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({ from: () => ({ select: () => ({ in: () => ({ eq: async () => ({ data: [{ id: 'c-lon', name: 'London', slug: 'london-gb' }], error: null }) }) }) }) }),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user, isLoading: false }) }));
vi.mock('@/hooks/useProfileCompletion', () => ({ useProfileCompletion: () => ({ status: h.status, refetch: async () => ({ status: h.status }) }) }));
vi.mock('@/lib/finishProfileChunk', () => ({ OFFLINE_LINE: 'offline', openFinishProfile: h.finish }));
vi.mock('@/lib/profileViewEmit', () => ({ emitProfileView: h.view }));
vi.mock('@/lib/featureFlags', async (load) => {
  const m = await load<typeof import('@/lib/featureFlags')>();
  return { ...m, flags: new Proxy(m.flags, { get: (t, k) => (k === 'signinPopup' ? h.popup : Reflect.get(t, k)) }) };
});
vi.mock('@/components/auth/SignInPopup', () => ({
  default: (p: { door: string; onRemember: () => void; onClose: () => void }) => (
    <div data-testid="popup">{p.door}<button onClick={p.onRemember}>send code</button><button onClick={p.onClose}>close popup</button></div>
  ),
}));
vi.mock('@/modules/dancer-app/screens/partner/PartnerStepOverlay', () => ({
  default: (p: { start: string; backLabel: string; onSaved: (l: boolean) => void; onClose: () => void }) => (
    <div data-testid="step">{p.start} {p.backLabel}<button onClick={() => p.onSaved(true)}>saved yes</button><button onClick={p.onClose}>step back</button></div>
  ),
}));

import MeetBoxes from '../MeetBoxes';
import { MeetUnder } from '@/modules/dancer-app/screens/meetup/meetHosts';
import { fetchTonightMeet, seekerLine } from '../meetApi';
import { readTonightTap, writeTonightTap } from '../tonightTap';

const DAY = '2027-01-15';
const TAP = 'tonight_tap_v1';
const mine = (state: string, o = {}) => ({ state, chat_id: null, other_city: false, ...o });
const meet = (o: Record<string, unknown> = {}) => ({
  date: DAY, joined_count: 4, chat_open: false, paused: false, full: false, mine: mine('none'),
  partner: { count: 5, me_looking: false, faces: [] }, ...o,
});
const looking = (count = 2) => ({ count, me_looking: true, faces: ['a.jpg', 'b.jpg'].slice(0, count) });
const weekWith = (state: string, o = {}) => ({
  ok: true, today: DAY,
  days: Array.from({ length: 7 }, (_, i) => ({ date: `2027-01-${15 + i}`, state: 'none', city_id: null, city_name: null, chat_id: null, closes_at: null, ...(i === 0 ? { state, ...o } : {}) })),
});
const me = { id: 'u1' };
const calls = (fn: string) => h.rpc.mock.calls.filter((c) => c[0] === fn);
const JOIN = 'register_party_interest_v1';

const Where = () => <div data-testid="where">{useLocation().pathname}</div>;
const tree = (client: QueryClient, at = '/tonight') => (
  <QueryClientProvider client={client}>
    <MemoryRouter initialEntries={[at]}>
      <Where />
      <Query />
      <Routes>
        <Route path="/tonight" element={<><MeetBoxes citySlug="london-gb" todayKey={DAY} /><MeetUnder night={null} /></>} />
        <Route path="*" element={null} />
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>
);
const show = (at?: string) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(tree(client, at));
  return () => view.rerender(tree(client, at));
};
const Query = () => <div data-testid="query">{useLocation().search}</div>;
const query = () => screen.getByTestId('query').textContent;
const where = () => screen.getByTestId('where').textContent;
/** In for tonight and the button is gone. */
const joinedLine = () => screen.findByText(/You\u2019re in\./);
const box = () => screen.findByTestId('tonight-count');
const joinBtn = () => screen.queryByTestId('tonight-join');
const tap = (id: string) => fireEvent.click(screen.getByTestId(id));

beforeEach(() => {
  localStorage.clear();
  Object.assign(h, { user: null, status: 'complete', meet: meet(), seekers: { allowed: false, rows: [] }, week: null, join: [{ ok: true }], leave: { ok: true }, popup: false, card: { data: null, error: { message: 'no function', code: 'PGRST202' } } });
  h.finish.mockReset().mockResolvedValue(true);
  h.view.mockReset();
  h.rpc.mockReset().mockImplementation(async (fn: string) => {
    if (fn === 'get_tonight_meet_v1') return h.meet ? { data: h.meet, error: null } : { data: null, error: { message: 'boom' } };
    if (fn === 'get_partner_seekers_v1') return { data: h.seekers, error: null };
    if (fn === 'get_party_week_v1') return { data: h.week, error: null };
    if (fn === 'get_party_meetup_v1') return h.card;
    const r = fn === JOIN ? (h.join.length > 1 ? h.join.shift() : h.join[0]) : h.leave;
    if (r === 'down') return { data: null, error: { message: 'down' } };
    if ((r as { ok?: boolean }).ok) h.meet = meet({ joined_count: 5, mine: fn === JOIN ? mine('joined') : mine('none') });
    return { data: r, error: null };
  });
});
afterEach(() => {
  cleanup();
  onlineManager.setOnline(true);
  vi.useRealTimers();
});

describe('join box: each state says what is true and offers only what works', () => {
  it.each([
    ['none', meet(), { join: true, says: '1 more and the chat opens' }],
    ['first', meet({ joined_count: 0 }), { join: true, says: '5 people open the chat' }],
    ['open, not in it', meet({ joined_count: 9, chat_open: true }), { join: true, says: 'The chat is open' }],
    ['joined', meet({ mine: mine('joined') }), { says: 'You\u2019re in. 1 more' }],
    ['joined, then paused', meet({ paused: true, mine: mine('joined') }), { says: 'Party chat is paused' }],
    ['left', meet({ joined_count: 8, chat_open: true, mine: mine('left') }), { says: 'You left tonight\u2019s chat.' }],
    ['banned', meet({ mine: mine('banned') }), { says: 'You can\u2019t use party chats at the moment.' }],
    ['paused', meet({ paused: true }), { says: 'Party chat is paused for a little while. Try again later.' }],
    ['full', meet({ joined_count: 200, chat_open: true, full: true }), { says: 'This chat is full right now.' }],
    ['other city', meet({ mine: mine('joined', { other_city: true }) }), { says: 'You\u2019re already in another city\u2019s chat tonight.' }],
  ] as [string, unknown, { join?: boolean; says: string }][])('%s', async (_n, reply, want) => {
    h.user = me;
    h.meet = reply as Record<string, unknown>;
    show();
    await box();
    expect(screen.getByTestId('tonight-join-box').textContent).toContain(want.says);
    expect(Boolean(joinBtn())).toBe(Boolean(want.join));
    // Joining is for good now: no state offers Leave.
    expect(screen.queryByTestId('tonight-leave')).toBeNull();
    expect(screen.queryByRole('button', { name: /leave/i })).toBeNull();
    expect(screen.queryByTestId('tonight-open-chat')).toBeNull();
  });

  it.each([
    ['tonight\u2019s chat', weekWith('open', { chat_id: 'chat-1' }), 'tonight-open-chat', false],
    ['last night\u2019s, not in tonight', weekWith('none'), 'tonight-last-night', true],
    ['last night\u2019s, in tonight', weekWith('in'), 'tonight-last-night', false],
  ])('open is %s', async (_n, week, link, canJoin) => {
    h.user = me;
    h.week = week;
    h.meet = meet({ mine: mine('open', { chat_id: 'chat-1' }) });
    show();
    await box();
    expect(screen.getByTestId(link).getAttribute('href')).toBe('/app/party-chat/chat-1');
    expect(Boolean(joinBtn())).toBe(canJoin);
  });

  it('names the other city when the week knows it', async () => {
    h.week = weekWith('in', { city_name: 'Bristol' });
    h.meet = meet({ mine: mine('joined', { other_city: true }) });
    expect((await fetchTonightMeet('c-lon')).mine).toMatchObject({ otherCity: true, otherCityName: 'Bristol', state: 'joined' });
  });

  it('loading shows no button; a failed read shows Try again and hides the partner box', async () => {
    h.meet = null as never;
    show();
    expect(joinBtn()).toBeNull();
    const retry = await screen.findByRole('button', { name: /try again/i });
    expect(screen.queryByTestId('tonight-partner-box')).toBeNull();
    h.meet = meet();
    fireEvent.click(retry);
    await box();
    expect(joinBtn()).toBeTruthy();
  });

  it('no signal says so', async () => {
    onlineManager.setOnline(false);
    show();
    expect(await screen.findByText('No signal')).toBeTruthy();
  });
});

describe('join', () => {
  it('a double tap sends one join, for the date the server gave', async () => {
    h.user = me;
    show();
    await box();
    act(() => { joinBtn()!.click(); joinBtn()!.click(); });
    await joinedLine();
    expect(calls(JOIN)).toEqual([[JOIN, { p_city_id: 'c-lon', p_party_date: DAY }]]);
    expect(joinBtn()).toBeNull();
  });

  it.each([
    ['down', "Couldn't join. Try again."],
    [{ ok: false, error: 'city_not_found' }, "Couldn't join. Try again."],
    [{ ok: false, error: 'not_today' }, "Couldn't join. Try again."],
  ])('a failed join (%j) says so and the button works again', async (reply, words) => {
    h.user = me;
    h.join = [reply, { ok: true }];
    show();
    await box();
    tap('tonight-join');
    expect((await screen.findByTestId('tonight-join-error')).textContent).toBe(words);
    await waitFor(() => expect((joinBtn() as HTMLButtonElement).disabled).toBe(false));
    tap('tonight-join');
    await joinedLine();
    expect(screen.queryByTestId('tonight-join-error')).toBeNull();
  });

  it('join saved but the re-read fails: still shows as in, no second Join', async () => {
    h.user = me;
    show();
    await box();
    const base = h.rpc.getMockImplementation() as (fn: string) => Promise<unknown>;
    h.rpc.mockImplementation(async (fn: string) => {
      const out = await base(fn);
      if (fn === JOIN) h.meet = null as unknown as Record<string, unknown>;
      return out;
    });
    tap('tonight-join');
    await joinedLine();
    expect(joinBtn()).toBeNull();
  });

  it('an open chat with no week read is a failed read, never last night\'s chat as tonight\'s', async () => {
    h.meet = meet({ chat_open: true, mine: mine('open', { chat_id: 'old' }) });
    h.week = null;
    await expect(fetchTonightMeet('c-lon')).rejects.toThrow('week read failed');
  });

  it('once in there is no way to leave, and nothing asks the server to', async () => {
    h.user = me;
    h.meet = meet({ mine: mine('joined') });
    show();
    await box();
    expect(screen.queryByText(/leave/i)).toBeNull();
    expect(calls('leave_party_date_v1')).toHaveLength(0);
  });

  it('joining with the meet-up in the database shows its card once for that night, and stays on the page', async () => {
    h.user = me;
    h.card = { data: { ok: true, joined: true, options: [{ id: 'after', label: 'After-party', count: 0, faces: [], on: false }], parties: [], wheres: [] }, error: null };
    show();
    await box();
    tap('tonight-join');
    expect(await screen.findByTestId('meet-opt-after')).toBeTruthy();
    expect(document.querySelectorAll('.pmu-sheet')).toHaveLength(1);
    expect(calls('get_party_meetup_v1')[0][1]).toEqual({ p_city_id: 'c-lon', p_party_date: DAY });
    expect(calls(JOIN)).toHaveLength(1);
    expect(where()).toBe('/tonight');
  });
  it('joining a chat that is already open goes into it (no meet-up in the database yet)', async () => {
    h.user = me;
    h.meet = meet({ joined_count: 8, chat_open: true });
    h.week = weekWith('open', { chat_id: 'chat-9' });
    h.rpc.mockImplementation(async (fn: string) => {
      if (fn === JOIN) h.meet = meet({ joined_count: 9, chat_open: true, mine: mine('open', { chat_id: 'chat-9' }) });
      if (fn === 'get_party_meetup_v1') return { data: null, error: { message: 'no function', code: 'PGRST202' } };
      return { data: fn === JOIN ? { ok: true } : fn === 'get_party_week_v1' ? h.week : h.meet, error: null };
    });
    show();
    await box();
    tap('tonight-join');
    await waitFor(() => expect(where()).toBe('/app/party-chat/chat-9'));
  });

  it('no dancer profile: the questions first, the tap kept for the way back', async () => {
    h.user = me;
    h.join = [{ ok: false, error: 'no_dancer_profile' }];
    show();
    await box();
    tap('tonight-join');
    await waitFor(() => expect(h.finish).toHaveBeenCalledTimes(1));
    expect(h.finish.mock.calls[0][1]).toBe('/finish-profile?returnTo=%2Ftonight');
    expect(readTonightTap('u1')).toMatchObject({ kind: 'join', date: DAY });
  });
});

describe('the remembered tap', () => {
  it('signed out: Join remembers the tap and goes to sign-in; back signed in it joins once', async () => {
    show();
    await box();
    tap('tonight-join');
    await waitFor(() => expect(where()).toBe('/auth'));
    expect(calls(JOIN)).toHaveLength(0);
    cleanup();
    h.user = me;
    show();
    await joinedLine();
    expect(calls(JOIN)).toHaveLength(1);
    expect(localStorage.getItem(TAP)).toBeNull();
    cleanup();
    show();
    await joinedLine();
    expect(calls(JOIN)).toHaveLength(1);
  });

  it('the sign-in box: remembered at the send, forgotten on close, nothing sent while it is open', async () => {
    h.popup = true;
    const again = show();
    await box();
    tap('tonight-join');
    expect((await screen.findByTestId('popup')).textContent).toContain('meet');
    fireEvent.click(screen.getByText('send code'));
    expect(localStorage.getItem(TAP)).toContain(DAY);
    h.user = me;
    again();
    await waitFor(() => expect(calls('get_tonight_meet_v1')).toHaveLength(2));
    await box();
    expect(screen.getByTestId('popup')).toBeTruthy();
    expect(calls(JOIN)).toHaveLength(0);
    cleanup();
    h.user = null;
    show();
    await box();
    tap('tonight-join');
    fireEvent.click(await screen.findByText('close popup'));
    expect(localStorage.getItem(TAP)).toBeNull();
    expect(calls(JOIN)).toHaveLength(0);
  });

  const old = (o: object) => localStorage.setItem(TAP, JSON.stringify({ kind: 'join', cityId: 'c-lon', date: DAY, at: Date.now(), userId: null, ...o }));
  it.each([
    ['expired', () => old({ at: Date.now() - 2 * 3600_000 - 1000 })],
    ['another account', () => old({ userId: 'u2' })],
    ['malformed', () => localStorage.setItem(TAP, '{x')],
  ])('%s: nothing is sent, the button shows', async (_n, set) => {
    set();
    h.user = me;
    show();
    await box();
    expect(joinBtn()).toBeTruthy();
    expect(localStorage.getItem(TAP)).toBeNull();
    expect(calls(JOIN)).toHaveLength(0);
  });

  it('a passed date (not_today) shows the button again, with no error', async () => {
    old({ date: '2027-01-14' });
    h.user = me;
    h.join = [{ ok: false, error: 'not_today' }];
    show();
    await waitFor(() => expect(calls(JOIN)).toHaveLength(1));
    expect(calls(JOIN)[0][1]).toEqual({ p_city_id: 'c-lon', p_party_date: '2027-01-14' });
    await waitFor(() => expect((joinBtn() as HTMLButtonElement).disabled).toBe(false));
    expect(screen.queryByTestId('tonight-join-error')).toBeNull();
    expect(localStorage.getItem(TAP)).toBeNull();
  });

  it('no answer keeps the tap and says so', async () => {
    old({});
    h.user = me;
    h.join = ['down'];
    show();
    await screen.findByTestId('tonight-join-error');
    expect(localStorage.getItem(TAP)).not.toBeNull();
  });
});

describe('partner box and See who', () => {
  const rows = [
    { dancer_id: 'me', first_name: 'Sam', avatar_url: 'm.jpg', goals: ['Practice'], role: 'Leader', dance_role: 'Follower', styles: [], me: true },
    { dancer_id: 'd1', first_name: 'Maya', avatar_url: 'a.jpg', goals: ['Practice'], role: 'Leader', dance_role: 'Follower', styles: ['Sensual'], me: false },
  ];

  it('signed out: the number only, and See who goes to sign-in with no join remembered', async () => {
    show();
    await box();
    expect(screen.getByTestId('tonight-partner-count').textContent).toBe('5 dancers in London looking for a partner');
    expect(document.querySelectorAll('.fgrid img')).toHaveLength(0);
    tap('tonight-see-who');
    await waitFor(() => expect(where()).toBe('/auth'));
    expect(localStorage.getItem(TAP)).toBeNull();
  });

  describe('?see=who opens See who, once', () => {
    const LINK = '/tonight?see=who';
    it.each<[string, Record<string, unknown>, Record<string, unknown>, string]>([
      ['looking: the list', { partner: looking() }, { allowed: true, rows }, 'dancers in London looking for a partner'],
      ['not looking: the ask', {}, {}, 'Looking for a partner too?'],
      ['no photo, not looking: the photo first', { viewer_needs_photo: true }, {}, 'Add your photo to see who'],
      ['no photo, looking: the photo first', { viewer_needs_photo: true, partner: looking() }, {}, 'Add your photo to see who'],
      ['photo gone since: the list read says so', { partner: looking() }, { allowed: true, rows: [], viewer_needs_photo: true }, 'Add your photo to see who'],
    ])('%s', async (_n, m, s, want) => {
      h.user = me;
      h.meet = meet(m);
      h.seekers = { allowed: false, rows: [], ...s };
      show(LINK);
      await waitFor(() => expect(screen.getByTestId('see-who-panel').textContent).toContain(want));
      expect(query()).toBe('');
      expect(where()).toBe('/tonight');
      fireEvent.click(screen.getByLabelText('Close'));
      await waitFor(() => expect(screen.queryByTestId('see-who-panel')).toBeNull());
    });
    it('signed out: sign-up, and back with it still asked for', async () => {
      show(LINK);
      await waitFor(() => expect(where()).toBe('/auth'));
      expect(new URLSearchParams(query()!).get('returnTo')).toBe(LINK);
      expect(Object.values({ ...localStorage })).toContain(LINK);
    });
    it('no photo: blank faces, and the button goes to the photo screen and back here', async () => {
      h.user = me;
      h.meet = meet({ viewer_needs_photo: true, partner: looking() });
      show();
      await box();
      expect(document.querySelectorAll('.fgrid .fc')).toHaveLength(2);
      expect(document.querySelectorAll('.fgrid img')).toHaveLength(0);
      tap('tonight-see-who');
      fireEvent.click(await screen.findByTestId('add-my-photo'));
      expect(where()).toBe('/app/me/photo');
      expect(new URLSearchParams(query()!).get('return')).toBe(LINK);
    });
    it('photo added elsewhere: coming back does not ask for it again', async () => {
      h.user = me;
      h.meet = meet({ viewer_needs_photo: true, partner: looking() });
      h.seekers = { allowed: false, rows: [], viewer_needs_photo: true };
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      const first = render(tree(client, LINK));
      await waitFor(() => expect(screen.getByTestId('see-who-panel').textContent).toContain('Add your photo'));
      first.unmount();
      writeMyDancerEdit(client, me.id, {} as never);
      h.meet = meet({ partner: looking() });
      h.seekers = { allowed: true, rows };
      render(tree(client, LINK));
      const panel = await screen.findByTestId('see-who-panel');
      expect(panel.textContent).not.toContain('Add your photo');
    });
    it('a failed read waits: Try again then opens it', async () => {
      h.user = me;
      h.meet = null as never;
      show(LINK);
      const again = await screen.findByRole('button', { name: 'Try again' });
      h.meet = meet();
      fireEvent.click(again);
      expect(await screen.findByTestId('im-looking')).toBeTruthy();
    });
  });

  it('not looking: the ask, then the step; closing saves nothing, saving opens the list', async () => {
    h.user = me;
    show();
    await box();
    tap('tonight-see-who');
    fireEvent.click(await screen.findByTestId('im-looking'));
    expect((await screen.findByTestId('step')).textContent).toContain('sheet Back to Tonight');
    fireEvent.click(screen.getByText('step back'));
    expect(screen.queryByTestId('see-who-panel')).toBeNull();
    tap('tonight-see-who');
    fireEvent.click(await screen.findByTestId('im-looking'));
    h.meet = meet({ partner: looking() });
    h.seekers = { allowed: true, rows };
    fireEvent.click(await screen.findByText('saved yes'));
    const row = await screen.findByTestId('seeker-row');
    expect(row.getAttribute('href')).toBe('/dancers/d1');
    expect(row.textContent).toContain('MayaWants a leader for classes');
    expect(screen.queryByText(/stop looking|change/i)).toBeNull();
    fireEvent.click(row);
    expect(h.view).toHaveBeenCalledWith({ personId: 'd1', profileType: 'dancer', context: 'tonight:partner' });
    expect(where()).toBe('/dancers/d1');
  });

  it('looking: faces in the box; only you says so; phone Back closes the panel', async () => {
    h.user = me;
    h.meet = meet({ partner: looking(1) });
    h.seekers = { allowed: true, rows: rows.slice(0, 1) };
    show();
    await box();
    expect(document.querySelectorAll('.fgrid img')).toHaveLength(1);
    expect(screen.getByTestId('tonight-partner-count').textContent).toBe('1 dancer in London looking for a partner');
    tap('tonight-see-who');
    expect(await screen.findByText('You are the only one so far.')).toBeTruthy();
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByTestId('see-who-panel')).toBeNull());
    expect(where()).toBe('/tonight');
  });

  it('nobody looking: Say you are looking opens the step at once', async () => {
    h.user = me;
    h.meet = meet({ partner: { count: 0, me_looking: false, faces: [] } });
    show();
    await box();
    tap('tonight-say-looking');
    expect(await screen.findByTestId('step')).toBeTruthy();
  });

  it.each([[true, true], [false, false]])('no dancer profile: questions first; back and looking=%s opens the list: %s', async (isLooking, opens) => {
    h.user = me;
    h.status = 'no_profile';
    show();
    await box();
    tap('tonight-see-who');
    await waitFor(() => expect(h.finish).toHaveBeenCalledTimes(1));
    cleanup();
    h.status = 'complete';
    h.meet = meet({ partner: { ...looking(), me_looking: isLooking } });
    h.seekers = { allowed: true, rows };
    show();
    await box();
    if (opens) expect(await screen.findByTestId('see-who-panel')).toBeTruthy();
    await waitFor(() => expect(localStorage.getItem(TAP)).toBeNull());
    expect(Boolean(screen.queryByTestId('see-who-panel'))).toBe(opens);
    expect(calls(JOIN)).toHaveLength(0);
  });

  it.each([
    [{ goals: ['Practice', 'Social dancing'], role: 'Follower' }, 'Wants a follower for social dancing and classes'],
    [{ goals: ['Social dancing', 'Practice', 'Performance', 'Competition'], role: 'Either' }, 'Wants a partner for any kind of dancing'],
    [{ goals: ['Competition prep'], role: 'Follower' }, 'Wants a follower for competitions'],
    [{ goals: ['Practice'], role: 'Leader', me: true }, 'Looking for a leader for classes'],
    [{ goals: [], role: null }, 'Follower \u00b7 Moderna'],
    [{ goals: [], role: null, danceRole: null, styles: [] }, 'Looking for a partner'],
    [{ goals: [], role: null, me: true }, 'Looking for a partner'],
  ])('row words %j', (o, words) => {
    expect(seekerLine({ danceRole: 'Follower', styles: ['Moderna'], me: false, ...o })).toBe(words);
  });
});

it('a tap is tied to the first account that reads it', () => {
  writeTonightTap({ kind: 'join', cityId: 'c', date: DAY, userId: null });
  expect(readTonightTap('u1')?.userId).toBe('u1');
  expect(readTonightTap('u2')).toBeNull();
});
