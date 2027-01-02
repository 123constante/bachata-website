// @vitest-environment jsdom
/** Nights poster card W2: the switch on both Nights screens, and the picker wiring (join / city pick / errors). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

type Reply = { data: unknown; error: { message: string } | null };
const h = vi.hoisted(() => ({
  going: true,
  calls: [] as { fn: string; args?: Record<string, unknown> }[],
  week: [] as unknown[],
  join: [] as unknown[],
  cities: [] as unknown[],
  home: { id: 'c-lon', name: 'London' } as { id: string; name: string } | null,
}));
/** Each list is a queue; the last entry repeats. */
const next = (q: unknown[]) => (q.length > 1 ? q.shift() : q[0]);
const reply = (v: unknown): Reply => (v instanceof Error ? { data: null, error: { message: v.message } } : { data: v, error: null });

vi.mock('../nightsTicketFlag', () => ({ NIGHTS_TICKET_QR_ENABLED: false }));
vi.mock('@/lib/goingCheckin', () => ({ get GOING_CHECKIN_ENABLED() { return h.going; } }));
vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
const supa = vi.hoisted(() => ({ rpc: null as unknown, from: null as unknown }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => supa }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: supa }));
vi.mock('@/contexts/CityContext', () => ({
  CityProvider: ({ children }: { children: React.ReactNode }) => children,
  useCity: () => ({ citySlug: 'london-gb', setCitySlug: () => {} }),
}));
vi.mock('../../../api/useMyDancerEdit', async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  useMyDancerEdit: () => ({ isPending: false, data: { complete: true, based_city_id: h.home?.id ?? null, city_name: h.home?.name ?? null } }),
}));

import { renderInShell, resetShell } from '@/modules/dancer-app/shell/renderInShell';
import { setTestUser } from '@/modules/dancer-app/shell/testAuth';
import PartyWeekPicker from '../PartyWeekPicker';

const DATES = ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
const LON = { id: 'c-lon', name: 'London' };
const MAN = { id: 'c-man', name: 'Manchester' };
type D = { state?: string; city_id?: string | null; city_name?: string | null; chat_id?: string | null; joined?: number };
const wk = (over: Record<number, D> = {}) => ({
  ok: true, hidden: false, today: DATES[0],
  days: DATES.map((date, i) => ({ date, state: 'none', city_id: null, city_name: null, chat_id: null, closes_at: null, ...over[i] })),
});
const inLon: D = { state: 'in', city_id: 'c-lon', city_name: 'London', joined: 4 };

Object.assign(supa, {
  rpc: async (fn: string, args?: Record<string, unknown>) => {
    h.calls.push({ fn, args });
    if (fn === 'get_my_going_v1') return { data: { upcoming: [], past: [] }, error: null };
    if (fn === 'my_tickets_v1') return { data: { tickets: [], truncated: false, total_count: 0 }, error: null };
    if (fn === 'get_party_card_v1') return { data: { state: 'none', city_id: null, chat_id: null, closes_at: null }, error: null };
    if (fn === 'get_party_week_v1') return reply(next(h.week));
    if (fn === 'register_party_interest_v1') return reply(next(h.join));
    if (fn === 'leave_party_date_v1') return reply({ ok: true, already: false });
    if (fn === 'get_party_chat_unread_v1') return reply({ ok: true, muted: false, unread: 0 });
    return { data: null, error: { message: `unexpected ${fn}` } };
  },
  from: () => ({ select: () => ({ eq: () => ({ order: async () => { h.calls.push({ fn: 'cities' }); const v = next(h.cities); return v instanceof Error ? { data: null, error: { message: 'x' } } : { data: v, error: null }; } }) }) }),
});

const flags = (poster: boolean) => {
  vi.stubEnv('VITE_ENABLE_PARTY_CHAT', 'true');
  vi.stubEnv('VITE_ENABLE_PARTY_WEEK', 'true');
  vi.stubEnv('VITE_ENABLE_NIGHTS_POSTER_CARD', poster ? 'true' : 'false');
};
const mount = () => {
  setTestUser({ id: 'u1' });
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/app']}>
        <Routes>
          <Route path="/app" element={<div className="dancer-app" data-look="poster"><PartyWeekPicker where="nights" /></div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};
const joins = () => h.calls.filter((c) => c.fn === 'register_party_interest_v1');
const TONIGHT = "Tonight\u2019s group chat";

beforeEach(() => {
  h.calls = []; h.week = [wk()]; h.join = [{ ok: true }]; h.cities = [[LON, MAN]]; h.home = LON; h.going = true;
});
afterEach(() => { cleanup(); resetShell(); vi.unstubAllEnvs(); });

describe.each([['NightsScreen', true], ['NightsOff', false]] as const)('%s', (_name, going) => {
  it.each([[true], [false]])('switch %s', async (on) => {
    h.going = going;
    flags(on);
    renderInShell({ path: '/app/nights' });
    if (on) {
      await screen.findByTestId('party-poster-card');
      expect(screen.getByRole('heading', { name: TONIGHT })).toBeTruthy();
      expect(screen.queryByRole('heading', { level: 1, name: 'Nights' })).toBeNull();
      expect(screen.queryByRole('region', { name: 'After-party: pick a night' })).toBeNull();
    } else {
      await screen.findByRole('region', { name: 'After-party: pick a night' });
      expect(screen.getByRole('heading', { level: 1, name: 'Nights' })).toBeTruthy();
      expect(screen.queryByTestId('party-poster-card')).toBeNull();
    }
  });
});

describe('picker wiring, switch on', () => {
  beforeEach(() => flags(true));

  it('Count me in joins the viewed night in the home city, no city question', async () => {
    mount();
    fireEvent.click(await screen.findByTestId('poster-join'));
    await waitFor(() => expect(joins()).toHaveLength(1));
    expect(joins()[0].args).toEqual({ p_city_id: 'c-lon', p_party_date: DATES[0] });
    expect(screen.queryByTestId('poster-city-pick')).toBeNull();
  });

  it('a second join on another night keeps the first night starred', async () => {
    h.week = [wk({ 0: inLon })];
    mount();
    await screen.findByTestId('party-poster-card');
    fireEvent.click(screen.getByTestId('poster-more'));
    fireEvent.click(screen.getByTestId(`poster-day-${DATES[1]}`));
    expect(screen.getByTestId('poster-note').textContent).toContain('in for Saturday.');
    expect((await screen.findByTestId('poster-join')).textContent).toBe('Join Sunday too');
    h.week = [wk({ 0: inLon, 1: inLon })];
    fireEvent.click(screen.getByTestId('poster-join'));
    await waitFor(() => expect(joins()).toHaveLength(1));
    expect(joins()[0].args).toEqual({ p_city_id: 'c-lon', p_party_date: DATES[1] });
    await waitFor(() => expect(screen.getByTestId('poster-note').textContent).toContain('Check the bell here. It shows when the chat opens.'));
    expect(screen.queryByTestId('poster-leave')).toBeNull();
    expect(screen.getByTestId(`poster-day-${DATES[0]}`).className).toContain('in');
    expect(screen.getByTestId(`poster-day-${DATES[1]}`).className).toContain('in');
  });

  it('several joined nights read "Saturday, Monday and Tuesday" on a fresh night', async () => {
    h.week = [wk({ 0: inLon, 2: inLon, 3: inLon })];
    mount();
    await screen.findByTestId('party-poster-card');
    fireEvent.click(screen.getByTestId('poster-more'));
    fireEvent.click(screen.getByTestId(`poster-day-${DATES[1]}`));
    expect(screen.getByTestId('poster-note').textContent).toContain('in for Saturday, Monday and Tuesday.');
  });

  it('no Leave, neither while joined nor once the chat is open', async () => {
    h.week = [wk({ 0: inLon, 1: { state: 'open', city_id: 'c-lon', city_name: 'London', chat_id: 'c0ffee00-1111-4222-8333-444455556666', joined: 7 } })];
    mount();
    // Default night is the open chat: Open the chat, no Leave.
    await screen.findByTestId('party-open-chat');
    expect(screen.queryByTestId('poster-leave')).toBeNull();
    fireEvent.click(screen.getByTestId('poster-more'));
    fireEvent.click(screen.getByTestId(`poster-day-${DATES[0]}`));
    expect(screen.getByTestId('poster-note').textContent).toContain('Check the bell here. It shows when the chat opens.');
    expect(screen.queryByTestId('poster-leave')).toBeNull();
  });

  it.each([
    ['no home city', null, [[LON, MAN]]],
    ['home city not in the active list', { id: 'c-gone', name: 'Gone' }, [[LON, MAN]]],
  ] as const)('%s: the city picker, a tap joins that city', async (_n, home, cities) => {
    h.home = home; h.cities = [...cities];
    mount();
    await screen.findByTestId('poster-city-pick');
    expect(screen.queryByTestId('poster-join')).toBeNull();
    fireEvent.click((await screen.findAllByTestId('party-city-row'))[1]);
    await waitFor(() => expect(joins()).toHaveLength(1));
    expect(joins()[0].args).toEqual({ p_city_id: 'c-man', p_party_date: DATES[0] });
  });

  it('cities query failed: the picker shows Try again, never a dead end', async () => {
    h.cities = [new Error('down'), [LON]];
    mount();
    fireEvent.click(await screen.findByTestId('party-cities-retry'));
    await screen.findByTestId('poster-join');
  });

  it('join error keeps the viewed night and shows the message', async () => {
    h.join = [new Error('boom')];
    mount();
    await screen.findByTestId('party-poster-card');
    fireEvent.click(screen.getByTestId('poster-more'));
    fireEvent.click(screen.getByTestId(`poster-day-${DATES[2]}`));
    fireEvent.click(screen.getByTestId('poster-join'));
    expect((await screen.findByTestId('party-week-error')).textContent).toBe('Could not join. Try again.');
    expect(screen.getByRole('heading', { name: "Monday\u2019s group chat" })).toBeTruthy();
  });

  it('week moved: the night-passed message and back to the default night', async () => {
    h.join = [{ ok: false, error: 'date_out_of_range' }];
    mount();
    await screen.findByTestId('party-poster-card');
    fireEvent.click(screen.getByTestId('poster-more'));
    fireEvent.click(screen.getByTestId(`poster-day-${DATES[2]}`));
    fireEvent.click(screen.getByTestId('poster-join'));
    expect((await screen.findByTestId('party-week-error')).textContent).toBe('That night has passed. Pick another.');
    expect(screen.getByRole('heading', { name: TONIGHT })).toBeTruthy();
  });
});
