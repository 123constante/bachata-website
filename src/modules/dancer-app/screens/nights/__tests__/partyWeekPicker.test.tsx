// @vitest-environment jsdom
/** After-party 7-day picker W1: flags, every state x where, start day, badges, join / leave / failures. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

type Reply = { data: unknown; error: { message: string } | null };
const h = vi.hoisted(() => ({
  calls: [] as { fn: string; args?: Record<string, unknown> }[],
  week: [] as unknown[],
  join: [] as unknown[],
  leave: [] as unknown[],
  card: null as unknown,
  unread: {} as Record<string, unknown>,
  cities: [] as unknown[],
  home: { id: 'c-lon', name: 'London' } as { id: string; name: string } | null,
  user: { id: 'u1' } as { id: string } | null,
  hold: null as null | Promise<void>,
  citiesHold: null as null | Promise<void>,
}));
/** Each list is a queue; the last entry repeats. */
const next = (q: unknown[]) => (q.length > 1 ? q.shift() : q[0]);
const reply = (v: unknown): Reply => (v instanceof Error ? { data: null, error: { message: v.message } } : { data: v, error: null });
vi.mock('@/integrations/supabase/rpcLoose', async () => {
  const { withBatches } = await import('../../../../../../tests/helpers/batchRpcFake');
  return {
  rpcLoose: withBatches(async (fn: string, args?: Record<string, unknown>) => {
    h.calls.push({ fn, args });
    if (fn === 'get_party_week_v1') return reply(await next(h.week));
    if (fn === 'register_party_interest_v1') { if (h.hold) await h.hold; const v = next(h.join); if (v === 'THROW') throw new Error('network down'); return reply(v); }
    if (fn === 'leave_party_date_v1') { if (h.hold) await h.hold; return reply(next(h.leave)); }
    if (fn === 'get_party_meetup_v1' && h.card) return reply(h.card);
    if (fn === 'get_party_chat_unread_v1') return reply(h.unread[args?.p_chat_id as string] ?? { ok: true, muted: false, unread: 0 });
    return { data: null, error: { message: `unexpected ${fn}` } };
  }),
  };
});
vi.mock('@/integrations/supabase/getSupabase', () => ({
  getSupabase: async () => ({
    from: () => ({ select: () => ({ eq: () => ({ order: async () => { h.calls.push({ fn: 'cities' }); if (h.citiesHold) await h.citiesHold; const v = next(h.cities); return v instanceof Error ? { data: null, error: { message: 'x' } } : { data: v, error: null }; } }) }) }),
  }),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: h.user }) }));
vi.mock('../../../api/useMyDancerEdit', () => ({
  useMyDancerEdit: () => ({ data: { based_city_id: h.home?.id ?? null, city_name: h.home?.name ?? null } }),
}));

import PartyWeekPicker from '../PartyWeekPicker';
import { defaultDay, parsePartyWeek } from '../partyWeekApi';

const DATES = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07'];
const CHAT = 'c0ffee00-1111-4222-8333-444455556666';
const LON = { id: 'c-lon', name: 'London' };
const MAN = { id: 'c-man', name: 'Manchester' };
type D = { state?: string; city_id?: string | null; city_name?: string | null; chat_id?: string | null };
const wk = (over: Record<number, D> = {}) => ({
  ok: true, hidden: false, today: DATES[0],
  days: DATES.map((date, i) => ({ date, state: 'none', city_id: null, city_name: null, chat_id: null, closes_at: null, ...over[i] })),
});
const inLon: D = { state: 'in', city_id: 'c-lon', city_name: 'London' };
const openLon: D = { state: 'open', city_id: 'c-lon', city_name: 'London', chat_id: CHAT };

const flags = (week: boolean, chat = true) => {
  vi.stubEnv('VITE_ENABLE_PARTY_WEEK', week ? 'true' : 'false');
  vi.stubEnv('VITE_ENABLE_PARTY_CHAT', chat ? 'true' : 'false');
};
const mount = (props: { where?: 'home' | 'nights'; ticketDates?: string[]; startDate?: string | null } = {}) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/app']}>
        <Routes>
          <Route path="/app" element={<div className="dancer-app" data-look="poster"><PartyWeekPicker where={props.where ?? 'nights'} {...props} /></div>} />
          <Route path="/app/party-chat/:id" element={<div data-testid="chat-route" />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};
const count = (fn: string) => h.calls.filter((c) => c.fn === fn).length;
const ready = () => screen.findByRole('group', { name: 'Pick a night' });
const day = (i: number) => screen.getByTestId(`party-day-${DATES[i]}`);

beforeEach(() => {
  h.calls = []; h.week = [wk()]; h.join = [{ ok: true }]; h.leave = [{ ok: true, already: false }];
  h.card = null; h.unread = {}; h.cities = [[LON, MAN]]; h.home = LON; h.user = { id: 'u1' }; h.hold = null; h.citiesHold = null;
  flags(true);
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

describe('flags', () => {
  it.each([[false, true], [true, false], [false, false]])('week %s chat %s: nothing, no RPC', async (w, c) => {
    flags(w, c);
    const { container } = mount();
    await new Promise((r) => setTimeout(r, 30));
    expect(container.querySelector('.pwk')).toBeNull();
    expect(h.calls).toHaveLength(0);
  });
});

describe('the meet-up card', () => {
  it.each([['tonight', 0], ['a later night', 3]])('joining %s shows it once, for that date and city', async (_n, i) => {
    h.card = { ok: true, joined: true, options: [{ id: 'after', label: 'After-party', count: 0, faces: [], on: false }], parties: [], wheres: [] };
    h.week = [wk(), wk({ [i]: inLon })];
    mount();
    await ready();
    fireEvent.click(day(i));
    fireEvent.click(await screen.findByTestId('party-join-home'));
    expect(await screen.findByTestId('meet-opt-after')).toBeTruthy();
    expect(document.querySelectorAll('.pmu-sheet')).toHaveLength(1);
    expect(h.calls.find((c) => c.fn === 'get_party_meetup_v1')?.args).toEqual({ p_city_id: 'c-lon', p_party_date: DATES[i] });
    expect(count('register_party_interest_v1')).toBe(1);
  });
});

describe('parsePartyWeek', () => {
  it.each([
    ['6 days', { ...wk(), days: wk().days.slice(0, 6) }, null],
    ['bad date', { ...wk(), days: wk().days.map((d, i) => (i === 2 ? { ...d, date: '3 Dec' } : d)) }, null],
    ['ok missing', { days: wk().days }, null],
  ])('%s -> null', (_n, v, out) => expect(parsePartyWeek(v)).toBe(out));
  it('open without chat_id -> in; unknown state -> none; ok:false / hidden -> hidden', () => {
    const p = parsePartyWeek(wk({ 1: { ...openLon, chat_id: null }, 2: { state: 'weird' } }));
    expect(p?.days[1].state).toBe('in');
    expect(p?.days[2].state).toBe('none');
    expect(parsePartyWeek({ ok: false, error: 'no_dancer_profile' })?.hidden).toBe(true);
    expect(parsePartyWeek({ ok: true, hidden: true, days: [] })?.hidden).toBe(true);
  });
});

describe('every state x where', () => {
  const CASES: [string, D, RegExp, string[]][] = [
    ['none', {}, /Join the London group\. The chat opens when 5 dancers join/, ['party-join-home', 'party-other-city']],
    ['in', inLon, /London group\. The chat opens when 5 dancers have joined\. Check the bell here to see when it does\./, []],
    ['open', openLon, /Plan your pre-party or after-party with the group\./, ['party-open-chat']],
    ['left', { state: 'left', city_id: 'c-lon', city_name: 'London' }, /This night\u2019s chat has closed for you\./, []],
    ['closed', { state: 'closed', city_id: 'c-lon', city_name: 'London', chat_id: CHAT }, /This night\u2019s chat has closed for you\./, []],
  ];
  for (const where of ['home', 'nights'] as const) {
    it.each(CASES)(`${where}: %s`, async (state, d, text, buttons) => {
      h.week = [wk({ 0: d })];
      mount({ where });
      await ready();
      const pick = screen.getByTestId(`party-pick-${state}`);
      expect(pick.textContent).toMatch(text);
      expect(pick.textContent).toMatch(/^Tonight \u00b7 Tuesday 1 December/);
      for (const b of buttons) expect(await screen.findByTestId(b)).toBeTruthy();
      expect(pick.querySelectorAll('button')).toHaveLength(buttons.length);
      if (state === 'in') expect(screen.getByText('You\u2019re in')).toBeTruthy();
      if (state === 'open') expect(screen.getByRole('heading', { name: 'London group is open' })).toBeTruthy();
      // No head count anywhere: the only digit next to "dancers" is the fixed 5 threshold.
      const all = document.body.textContent ?? '';
      expect(all).not.toMatch(/people|going|\d+\s*(\/|of)\s*5/i);
      expect((all.match(/\d+\s+dancers/g) ?? []).every((m) => m === '5 dancers')).toBe(true);
    });
  }
  it('open button goes to the chat', async () => {
    h.week = [wk({ 0: openLon })];
    mount();
    fireEvent.click(await screen.findByTestId('party-open-chat'));
    expect(await screen.findByTestId('chat-route')).toBeTruthy();
  });
});

describe('start day', () => {
  it.each([
    ['open day first', wk({ 3: openLon, 5: openLon }), DATES[4], DATES[3]],
    ['startDate in week', wk({ 2: inLon }), DATES[4], DATES[4]],
    ['today', wk(), null, DATES[0]],
    ['startDate outside week', wk(), '2026-12-20', DATES[0]],
  ])('%s', async (_n, w, start, want) => {
    const p = parsePartyWeek(w);
    expect(p && defaultDay(p, start)).toBe(want);
    h.week = [w];
    mount({ startDate: start });
    await ready();
    expect(screen.getByTestId(`party-day-${want}`).className).toMatch(/\bsel\b/);
  });
  it('tap a day selects it, no RPC; aria labels', async () => {
    h.week = [wk({ 4: inLon })];
    mount();
    await ready();
    // A night this person is in reads its meet-up card; nothing else is asked.
    const others = () => h.calls.filter((c) => c.fn !== 'get_party_meetup_v1').length;
    const before = others();
    fireEvent.click(day(4));
    expect(day(4).className).toMatch(/\bsel\b/);
    expect(day(4).className).toMatch(/\bin\b/);
    expect(others()).toBe(before);
    expect(day(4).getAttribute('aria-label')).toBe("Saturday 5 December, you're in London");
    expect(day(0).getAttribute('aria-label')).toBe('Tuesday 1 December');
    expect(day(0).textContent).toBe('Tue1');
  });
});

describe('badges', () => {
  it('TIX on ticket dates', async () => {
    mount({ ticketDates: [DATES[3]] });
    await ready();
    expect(day(3).querySelector('.tk')?.textContent).toBe('TIX');
    expect(day(2).querySelector('.tk')).toBeNull();
  });
  it.each([
    [{ ok: true, muted: false, unread: 0 }, null, 'Friday 4 December, chat open'],
    [{ ok: true, muted: false, unread: 4 }, '4', 'Friday 4 December, chat open, 4 new messages'],
    [{ ok: true, muted: true, unread: 4 }, null, 'Friday 4 December, chat open'],
    [{ ok: true, muted: false, unread: 120 }, '99+', 'Friday 4 December, chat open, 99+ new messages'],
  ])('unread %j', async (u, badge, label) => {
    h.week = [wk({ 3: openLon })];
    h.unread = { [CHAT]: u };
    mount();
    await ready();
    if (badge) await waitFor(() => expect(day(3).querySelector('.ct')?.textContent).toBe(badge));
    else { await waitFor(() => expect(count('get_party_chat_unread_v1')).toBe(1)); await new Promise((r) => setTimeout(r, 10)); expect(day(3).querySelector('.ct')).toBeNull(); }
    expect(day(3).getAttribute('aria-label')).toBe(label);
  });
});

describe('join', () => {
  it('home city joins the selected date; week refetched, reply keys ignored', async () => {
    h.week = [wk(), wk({ 2: inLon })];
    h.join = [{ ok: true, state: 'none', city_name: 'Elsewhere' }];
    mount();
    await ready();
    fireEvent.click(day(2));
    fireEvent.click(await screen.findByTestId('party-join-home'));
    await screen.findByTestId('party-pick-in');
    expect(h.calls.find((c) => c.fn === 'register_party_interest_v1')?.args).toEqual({ p_city_id: 'c-lon', p_party_date: DATES[2] });
    expect(count('get_party_week_v1')).toBe(2);
    expect(screen.queryByText(/Elsewhere/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('one active city: that city button directly, no list', async () => {
    h.cities = [[LON]]; h.home = null;
    mount();
    expect((await screen.findByTestId('party-join-only')).textContent).toBe('Join London group');
    expect(screen.queryByTestId('party-other-city')).toBeNull();
    expect(screen.getByTestId('party-pick-none').textContent).toMatch(/Join the London group\./);
  });
  it('Other city: list + Back; a row joins that city', async () => {
    mount();
    fireEvent.click(await screen.findByTestId('party-other-city'));
    const rows = await screen.findAllByTestId('party-city-row');
    expect(rows.map((r) => r.textContent)).toEqual(['London', 'Manchester']);
    fireEvent.click(screen.getByTestId('party-city-back'));
    expect(screen.queryByTestId('party-city-row')).toBeNull();
    fireEvent.click(screen.getByTestId('party-other-city'));
    fireEvent.click((await screen.findAllByTestId('party-city-row'))[1]);
    await waitFor(() => expect(h.calls.find((c) => c.fn === 'register_party_interest_v1')?.args?.p_city_id).toBe('c-man'));
  });
  it('cities fail: line + retry; home button still works', async () => {
    h.cities = [new Error('x'), [LON, MAN]];
    mount();
    fireEvent.click(await screen.findByTestId('party-other-city'));
    expect(await screen.findByText('Could not load cities. Try again')).toBeTruthy();
    expect(screen.getByTestId('party-join-home')).toBeTruthy();
    fireEvent.click(screen.getByTestId('party-cities-retry'));
    expect(await screen.findAllByTestId('party-city-row')).toHaveLength(2);
  });
  it.each([[{ ok: false, error: 'city_not_found' }], [new Error('net')]])('fail %j keeps day + city list, shows line', async (r) => {
    h.join = [r];
    mount();
    await ready();
    fireEvent.click(day(5));
    fireEvent.click(await screen.findByTestId('party-other-city'));
    fireEvent.click((await screen.findAllByTestId('party-city-row'))[1]);
    expect((await screen.findByRole('alert')).textContent).toBe('Could not join. Try again.');
    expect(day(5).className).toMatch(/\bsel\b/);
    expect(screen.getAllByTestId('party-city-row')).toHaveLength(2);
    expect((screen.getAllByTestId('party-city-row')[1] as HTMLButtonElement).disabled).toBe(false);
    expect(count('get_party_week_v1')).toBe(2);
  });
  it.each([
    ['full', 'This chat is full right now.'],
    ['paused', 'Party chat is paused for a little while. Try again later.'],
  ])('%s: shows the approved line and keeps the day selected', async (e, line) => {
    h.join = [{ ok: false, error: e }];
    mount();
    await ready();
    fireEvent.click(day(5));
    fireEvent.click(await screen.findByTestId('party-join-home'));
    expect((await screen.findByRole('alert')).textContent).toBe(line);
    expect(day(5).className).toMatch(/\bsel\b/);
  });
  it.each(['date_out_of_range', 'not_today'])('%s: refetch, line, selection back to default', async (e) => {
    h.join = [{ ok: false, error: e }];
    mount();
    await ready();
    fireEvent.click(day(6));
    fireEvent.click(await screen.findByTestId('party-join-home'));
    expect((await screen.findByRole('alert')).textContent).toBe('That night has passed. Pick another.');
    expect(count('get_party_week_v1')).toBe(2);
    expect(day(0).className).toMatch(/\bsel\b/);
  });
  it('already in another city that night: the week shows it + line', async () => {
    h.week = [wk(), wk({ 0: { state: 'in', city_id: 'c-man', city_name: 'Manchester' } })];
    h.join = [{ ok: true, already: true, already_in_city_name: 'Manchester' }];
    mount();
    fireEvent.click(await screen.findByTestId('party-join-home'));
    expect((await screen.findByRole('alert')).textContent).toBe('You\u2019re already in the Manchester group that night.');
    expect(screen.getByTestId('party-pick-in').textContent).toMatch(/Manchester group\./);
  });
  it('double tap = one join; Joining\u2026 while sending', async () => {
    let release!: () => void;
    h.hold = new Promise<void>((r) => { release = r; });
    mount();
    const b = await screen.findByTestId('party-join-home');
    fireEvent.click(b);
    fireEvent.click(b);
    await waitFor(() => expect(b.textContent).toBe('Joining\u2026'));
    expect((b as HTMLButtonElement).disabled).toBe(true);
    release();
    await waitFor(() => expect(count('get_party_week_v1')).toBe(2));
    expect(count('register_party_interest_v1')).toBe(1);
  });
});

describe('day buttons while sending', () => {
  it('disabled while a join is pending, enabled after', async () => {
    let release!: () => void;
    h.hold = new Promise<void>((r) => { release = r; });
    mount();
    fireEvent.click(await screen.findByTestId('party-join-home'));
    await waitFor(() => expect((day(0) as HTMLButtonElement).disabled).toBe(true));
    for (let i = 0; i < 7; i++) expect((day(i) as HTMLButtonElement).disabled).toBe(true);
    release();
    await waitFor(() => expect((day(0) as HTMLButtonElement).disabled).toBe(false));
    for (let i = 0; i < 7; i++) expect((day(i) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe('day buttons re-enable after every kind of settle', () => {
  it.each([
    ['join ok', 'join', { ok: true }, wk()],
    ['join ok:false', 'join', { ok: false, error: 'city_not_found' }, wk()],
    ['join throws', 'join', 'THROW', wk()],
  ] as const)('%s: disabled while pending, enabled after', async (_n, _kind, r, week) => {
    let release!: () => void;
    h.hold = new Promise<void>((res) => { release = res; });
    h.week = [week];
    h.join = [r];
    mount();
    fireEvent.click(await screen.findByTestId('party-join-home'));
    await waitFor(() => expect((day(0) as HTMLButtonElement).disabled).toBe(true));
    for (let i = 0; i < 7; i++) expect((day(i) as HTMLButtonElement).disabled).toBe(true);
    release();
    await waitFor(() => expect((day(0) as HTMLButtonElement).disabled).toBe(false));
    for (let i = 0; i < 7; i++) expect((day(i) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe('no way to leave', () => {
  it.each([
    ['in', inLon],
    ['open', openLon],
    ['in, the chat exists already', { ...inLon, chat_exists: true }],
  ])('%s', async (_n, d) => {
    h.week = [wk({ 0: d as D })];
    mount();
    await ready();
    expect(screen.queryByTestId('party-leave')).toBeNull();
    expect(screen.queryByText(/leave/i)).toBeNull();
    expect(count('leave_party_date_v1')).toBe(0);
  });
});

describe('load / fail / hidden', () => {
  it('loading = 7 ghosts + line, no buttons', async () => {
    h.week = [new Promise(() => undefined)];
    const { container } = mount();
    expect(screen.getAllByTestId('party-week-ghost')).toHaveLength(7);
    expect(screen.getByText('Loading this week\u2026')).toBeTruthy();
    expect(container.querySelectorAll('button')).toHaveLength(0);
  });
  it('week fail on home = nothing', async () => {
    h.week = [new Error('x')];
    const { container } = mount({ where: 'home' });
    await waitFor(() => expect(count('get_party_week_v1')).toBe(1));
    await new Promise((r) => setTimeout(r, 10));
    expect(container.querySelector('.pwk')).toBeNull();
  });
  it('week fail on nights = Try again works', async () => {
    h.week = [new Error('x'), wk()];
    mount({ where: 'nights' });
    expect(await screen.findByText('Could not load this week.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await ready();
  });
  it.each([[{ ok: true, hidden: true, days: [] }], [{ ok: false, error: 'not_signed_in' }]])('hidden %j = nothing', async (w) => {
    h.week = [w];
    const { container } = mount();
    await waitFor(() => expect(count('get_party_week_v1')).toBe(1));
    await new Promise((r) => setTimeout(r, 10));
    expect(container.querySelector('.pwk')).toBeNull();
  });
  it('no user = nothing, no RPC', async () => {
    h.user = null;
    const { container } = mount();
    await new Promise((r) => setTimeout(r, 20));
    expect(container.querySelector('.pwk')).toBeNull();
    expect(h.calls).toHaveLength(0);
  });
});

describe('dancer group box (switch VITE_ENABLE_DANCER_RATE_AND_GROUP)', () => {
  const gbOn = () => vi.stubEnv('VITE_ENABLE_DANCER_RATE_AND_GROUP', 'true');
  const withJoined = (i: number, joined: number | undefined, extra: Record<string, unknown> = {}, d: D = {}) => {
    const w = wk({ [i]: d });
    (w.days[i] as Record<string, unknown>).joined = joined;
    Object.assign(w.days[i], extra);
    return w;
  };
  const blocks = (c: HTMLElement) => Array.from(c.querySelectorAll('[data-testid="party-blocks"] i')).map((e) => e.className);

  it('parses joined and chat_exists; bad values become null / false', () => {
    const w = parsePartyWeek({ ...wk(), days: wk().days.map((d, i) => ({ ...d, joined: [3, -1, 2.5, '4', null, undefined, 0][i], chat_exists: i === 0 })) });
    expect(w?.days.map((d) => d.joined)).toEqual([3, null, null, null, null, null, 0]);
    expect(w?.days.map((d) => d.chatExists)).toEqual([true, false, false, false, false, false, false]);
  });

  it('switch off: today\u2019s box, no blocks, no tag', async () => {
    h.week = [withJoined(0, 4)];
    const { container } = mount();
    await ready();
    expect(screen.getByText('Pick a night this week')).toBeTruthy();
    expect(container.querySelector('.seg, .tag')).toBeNull();
  });

  it.each([
    [0, /Be the first in/, '0 of 5 joined', 0],
    [4, /Only 1 more and it opens/, '4 of 5 joined', 4],
    [5, /Chat is open!/, '5 of 5 joined', 5],
    [9, /Chat is open!/, '9 joined', 5],
  ])('%s joined', async (n, big, line, filled) => {
    gbOn();
    h.week = [withJoined(0, n)];
    const { container } = mount();
    await ready();
    expect(container.querySelector('.big')?.textContent).toMatch(big);
    expect(screen.getByTestId('party-count').textContent).toBe(line);
    const b = blocks(container as HTMLElement);
    expect(b.filter((c) => c.includes('f'))).toHaveLength(filled);
    expect(b.filter((c) => c.includes('me'))).toHaveLength(0);
    expect(b.filter((c) => c === 'next')).toHaveLength(n >= 5 ? 0 : 1);
    expect(screen.getByText('Pre-party or after-party?').tagName).toBe('H4');
    expect(screen.getByText('Pick a day this week')).toBeTruthy();
    expect(container.querySelector('.tag')?.textContent).toMatch(/closes tomorrow at 12 noon/);
  });

  it('null count: sentence only, no big line, blocks or count', async () => {
    gbOn();
    h.week = [withJoined(0, undefined)];
    const { container } = mount();
    await ready();
    expect(screen.getByText('The chat opens when 5 dancers join.')).toBeTruthy();
    expect(container.querySelector('.big, .seg, .sub')).toBeNull();
  });

  it('none + chatExists says the chat is open', async () => {
    gbOn();
    h.week = [withJoined(0, 3, { chat_exists: true })];
    const { container } = mount();
    await ready();
    expect(container.querySelector('.big')?.textContent).toBe('Chat is open!');
  });

  it('amber block only when I am in; no Leave before or after the chat exists', async () => {
    gbOn();
    h.week = [withJoined(0, 3, {}, inLon)];
    const a = mount();
    await ready();
    expect(blocks(a.container as HTMLElement)[2]).toContain('me');
    expect(screen.getByText('You\u2019re in')).toBeTruthy();
    expect(screen.queryByTestId('party-leave')).toBeNull();
    expect(screen.getByText(/Check the bell here\. It shows when the chat opens\./)).toBeTruthy();
    cleanup();
    h.week = [withJoined(0, 3, { chat_exists: true }, inLon)];
    mount();
    await ready();
    expect(screen.queryByTestId('party-leave')).toBeNull();
  });

  it('later day: tag names the next weekday from closes_at (London)', async () => {
    gbOn();
    h.week = [withJoined(2, 1, { closes_at: '2026-12-04T12:00:00Z' })];
    const { container } = mount();
    await ready();
    fireEvent.click(day(2));
    expect(container.querySelector('.tag')?.textContent).toMatch(/closes Friday at 12 noon/);
    expect(screen.getByText(/for Thursday\./)).toBeTruthy();
  });

  it('closed day: no tag, no blocks', async () => {
    gbOn();
    h.week = [withJoined(0, 5, {}, { state: 'closed' })];
    const { container } = mount();
    await ready();
    expect(screen.getByText('This night\u2019s chat has closed for you.')).toBeTruthy();
    expect(container.querySelector('.tag, .seg')).toBeNull();
  });

  it('one city: no city name or Other city; join still sends the city id', async () => {
    gbOn();
    h.cities = [[LON]];
    h.week = [withJoined(0, 2)];
    const { container } = mount();
    await ready();
    const btn = await screen.findByTestId('party-join-only');
    expect(btn.textContent).toBe('Join the group');
    expect(container.textContent).not.toMatch(/London|Other city/);
    fireEvent.click(btn);
    await waitFor(() => expect(h.calls.find((c) => c.fn === 'register_party_interest_v1')?.args).toEqual({ p_city_id: 'c-lon', p_party_date: DATES[0] }));
  });

  it('one city, state in: no city name anywhere', async () => {
    gbOn();
    h.cities = [[LON]];
    h.week = [withJoined(0, 2, {}, inLon)];
    const { container } = mount();
    await ready();
    await waitFor(() => expect(count('cities')).toBe(1));
    expect(container.textContent).not.toMatch(/London/);
    expect(day(0).getAttribute('aria-label')).toBe("Tuesday 1 December, you're in");
  });

  it('two cities keep the city buttons', async () => {
    gbOn();
    h.week = [withJoined(0, 2)];
    const { container } = mount();
    await ready();
    expect(await screen.findByTestId('party-join-home')).toBeTruthy();
    expect(container.textContent).toMatch(/Join London group/);
    expect(screen.getByTestId('party-other-city')).toBeTruthy();
    expect(container.querySelector('.seg')).not.toBeNull();
  });

  it('confetti on a join (36 pieces, gone after 1.4s)', async () => {
    gbOn();
    h.cities = [[LON]];
    h.week = [withJoined(0, 2), withJoined(0, 3, {}, inLon)];
    mount();
    await ready();
    fireEvent.click(await screen.findByTestId('party-join-only'));
    await waitFor(() => expect(screen.getByTestId('party-confetti').children).toHaveLength(36));
    await waitFor(() => expect(screen.queryByTestId('party-confetti')).toBeNull(), { timeout: 2500 });
  });

  it('confetti when an open day is first shown; none with reduced motion', async () => {
    gbOn();
    h.week = [withJoined(0, 7, {}, openLon)];
    mount();
    await ready();
    expect(screen.getByTestId('party-confetti')).toBeTruthy();
    cleanup();
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    mount();
    await ready();
    expect(screen.queryByTestId('party-confetti')).toBeNull();
    vi.unstubAllGlobals();
  });

  it('fix 1: cities loading = one disabled Join the group, no city name, no Other city; failed keeps the fallback', async () => {
    gbOn();
    let release = () => {};
    h.citiesHold = new Promise<void>((r) => { release = r; });
    h.week = [withJoined(0, 2)];
    const { container } = mount();
    await ready();
    const btn = await screen.findByTestId('party-join-loading');
    expect((btn as HTMLButtonElement).disabled).toBe(true);
    expect(btn.textContent).toBe('Join the group');
    expect(container.textContent).not.toMatch(/London|Other city/);
    release();
    await waitFor(() => expect(screen.queryByTestId('party-join-loading')).toBeNull());
    cleanup();
    h.citiesHold = null;
    h.cities = [new Error('x')];
    mount();
    await ready();
    expect(await screen.findByTestId('party-join-home')).toBeTruthy();
    expect(screen.getByTestId('party-other-city')).toBeTruthy();
  });

  it('fix 2: two cities, in / open keep the city words', async () => {
    gbOn();
    h.week = [withJoined(0, 3, {}, inLon), withJoined(0, 3, {}, openLon)];
    const a = mount();
    await ready();
    expect(a.container.textContent).toMatch(/London group\./);
    cleanup();
    h.week = [withJoined(0, 7, {}, openLon)];
    mount();
    await ready();
    expect(screen.getByText('London group is open')).toBeTruthy();
  });

  it('fix 3: chat open with fewer than 5 says N joined, no dashed or pulsing block', async () => {
    gbOn();
    h.week = [withJoined(0, 2, { chat_exists: true })];
    const { container } = mount();
    await ready();
    expect(screen.getByTestId('party-count').textContent).toBe('2 joined');
    expect(blocks(container as HTMLElement).filter((c) => c === 'next')).toHaveLength(0);
  });

  it('fix 4: pop plays once per join, not again after switching day and back', async () => {
    gbOn();
    h.cities = [[LON]];
    h.week = [withJoined(0, 2), withJoined(0, 3, {}, inLon)];
    const { container } = mount();
    await ready();
    fireEvent.click(await screen.findByTestId('party-join-only'));
    await waitFor(() => expect(container.querySelector('.pop')).not.toBeNull());
    fireEvent.click(day(1));
    fireEvent.click(day(0));
    expect(container.querySelector('.pop')).toBeNull();
  });

  it('closes_at wins over date+1 for the weekday', async () => {
    gbOn();
    h.week = [withJoined(2, 1, { closes_at: '2026-12-07T12:00:00Z' })];
    const { container } = mount();
    await ready();
    fireEvent.click(day(2));
    expect(container.querySelector('.tag')?.textContent).toMatch(/closes Monday at 12 noon/);
  });

  it('open confetti fires once per mount: switching day and back does not replay it', async () => {
    gbOn();
    h.week = [withJoined(0, 7, {}, openLon)];
    mount();
    await ready();
    expect(screen.getByTestId('party-confetti')).toBeTruthy();
    await waitFor(() => expect(screen.queryByTestId('party-confetti')).toBeNull(), { timeout: 2500 });
    fireEvent.click(day(1));
    fireEvent.click(day(0));
    expect(screen.queryByTestId('party-confetti')).toBeNull();
  });

  it('unmount clears the confetti timer', async () => {
    gbOn();
    h.week = [withJoined(0, 7, {}, openLon)];
    const st = vi.spyOn(globalThis, 'setTimeout');
    const ct = vi.spyOn(globalThis, 'clearTimeout');
    const { unmount } = mount();
    await ready();
    await screen.findByTestId('party-confetti');
    const i = st.mock.calls.findIndex((c) => c[1] === 1400);
    expect(i).toBeGreaterThanOrEqual(0);
    const id = st.mock.results[i].value;
    ct.mockClear();
    unmount();
    expect(ct).toHaveBeenCalledWith(id);
    st.mockRestore();
    ct.mockRestore();
  });
});
