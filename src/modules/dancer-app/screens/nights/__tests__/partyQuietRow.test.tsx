// @vitest-environment jsdom
/** Home quiet chat row (Look D): the state table, errors, and the switch. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

type Reply = { data: unknown; error: { message: string } | null };
const h = vi.hoisted(() => ({
  calls: [] as string[],
  week: null as unknown,
  join: { ok: true } as unknown,
  leave: { ok: true, already: false } as unknown,
}));
const reply = (v: unknown): Reply => ({ data: v, error: null });
vi.mock('@/hooks/useAuth', async (importOriginal) =>
  (await import('@/modules/dancer-app/shell/testAuth')).authModuleMock(importOriginal));
const supa = vi.hoisted(() => ({ rpc: null as unknown, from: null as unknown }));
vi.mock('@/integrations/supabase/getSupabase', () => ({ getSupabase: async () => supa }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: supa }));
vi.mock('../../../api/useMyDancerEdit', async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  useMyDancerEdit: () => ({ isPending: false, data: { complete: true, based_city_id: 'c-lon', city_name: 'London' } }),
}));

import { setTestUser } from '@/modules/dancer-app/shell/testAuth';
import PartyWeekPicker from '../PartyWeekPicker';

const DATES = ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
type D = { state?: string; city_id?: string | null; city_name?: string | null; chat_id?: string | null; joined?: number };
const wk = (first: D = {}, hidden = false) => ({
  ok: true, hidden, today: DATES[0],
  days: DATES.map((date, i) => ({ date, state: 'none', city_id: null, city_name: null, chat_id: null, closes_at: null, ...(i === 0 ? first : {}) })),
});
Object.assign(supa, {
  rpc: async (fn: string) => {
    h.calls.push(fn);
    if (fn === 'get_party_week_v1') return reply(h.week);
    if (fn === 'register_party_interest_v1') return reply(h.join);
    if (fn === 'leave_party_date_v1') return reply(h.leave);
    if (fn === 'get_party_chat_unread_v1') return reply({ ok: true, muted: false, unread: 0 });
    return { data: null, error: { message: `unexpected ${fn}` } };
  },
  from: () => ({ select: () => ({ eq: () => ({ order: async () => ({ data: [{ id: 'c-lon', name: 'London' }, { id: 'c-man', name: 'Manchester' }], error: null }) }) }) }),
});

const mount = (where: 'home' | 'nights' = 'home') => {
  setTestUser({ id: 'u1' });
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/app']}>
        <Routes>
          <Route path="/app" element={<div className="dancer-app" data-look="poster"><PartyWeekPicker where={where} /></div>} />
          <Route path="/app/party-chat/:id" element={<p data-testid="chat-route">chat</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};
const RQ = '\u2019';
const quiet = () => document.querySelector('.pq-card');
const q = (sel: string) => quiet()?.querySelector(sel)?.textContent ?? null;

beforeEach(() => {
  h.calls = []; h.week = wk(); h.join = { ok: true }; h.leave = { ok: true, already: false };
  vi.stubEnv('VITE_ENABLE_PARTY_CHAT', 'true');
  vi.stubEnv('VITE_ENABLE_PARTY_WEEK', 'true');
  vi.stubEnv('VITE_ENABLE_NIGHTS_POSTER_CARD', 'false');
  vi.stubEnv('VITE_ENABLE_HOME_QUIET', 'true');
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

const IN = (joined?: number): D => ({ state: 'in', city_id: 'c-lon', city_name: 'London', ...(joined === undefined ? {} : { joined }) });
describe('state table (tonight)', () => {
  it.each([
    ['not joined', {}, 'Meet dancers tonight', 'Join the group chat. It opens when 7 dancers are in.', 'Count me in'],
    ['in, joined null', IN(), `\u2713 You${RQ}re in tonight${RQ}s chat`, 'Opens when 7 dancers are in.', 'Waiting for 7'],
    ['in, joined 0', IN(0), `\u2713 You${RQ}re in tonight${RQ}s chat`, 'Opens when 7 dancers are in.', 'Waiting for 7'],
    ['in, joined 2', IN(2), `\u2713 You${RQ}re in tonight${RQ}s chat`, 'Opens when 7 dancers are in.', 'Waiting for 7'],
    ['in, joined 3', IN(3), `\u2713 You${RQ}re in tonight${RQ}s chat`, 'Opens when 7 dancers are in.', '4 more to open'],
    ['in, joined 6', IN(6), `\u2713 You${RQ}re in tonight${RQ}s chat`, 'Opens when 7 dancers are in.', '1 more to open'],
    ['in, joined 7', IN(7), `\u2713 You${RQ}re in tonight${RQ}s chat`, 'Opens when 7 dancers are in.', 'Waiting for 7'],
    ['open', { state: 'open', chat_id: 'ch1', city_id: 'c-lon', city_name: 'London' }, `Tonight${RQ}s chat is open`, 'Chat is open!', 'Open the chat'],
    ['closed', { state: 'closed' }, `Tonight${RQ}s chat`, `This night${RQ}s chat has closed for you.`, null],
    ['left', { state: 'left' }, `Tonight${RQ}s chat`, `This night${RQ}s chat has closed for you.`, null],
  ])('%s', async (_n, day, title, line, ctl) => {
    h.week = wk(day as D);
    mount();
    await screen.findByTestId('party-poster-card');
    expect(q('h4')).toBe(title);
    expect(q('.pq-line')).toBe(line);
    const right = () => quiet()?.querySelector('.pq-btn, .pq-pill')?.textContent ?? null;
    await waitFor(() => expect(right()).toBe(ctl));
  });

  it('small lines', async () => {
    h.week = wk();
    mount();
    await screen.findByTestId('party-poster-card');
    expect(q('.pq-small')).toContain('Only chat members see your name.');
    cleanup(); h.week = wk(IN(4)); mount();
    await screen.findByTestId('poster-leave');
    expect(q('.pq-small')).toContain(`We${RQ}ll email you when it opens.`);
    expect(screen.getByTestId('poster-leave').textContent).toBe('Leave Saturday');
    cleanup(); h.week = wk({ state: 'open', chat_id: 'c' }); mount();
    await screen.findByTestId('party-open-chat');
    expect(q('.pq-small')).toContain('Only chat members see your name. Mute or report anytime.');
    cleanup(); h.week = wk({ state: 'closed' }); mount();
    await screen.findByTestId('party-poster-card');
    expect(q('.pq-small')).toBe('Other nights');
  });

  it('open chat navigates', async () => {
    h.week = wk({ state: 'open', chat_id: 'ch1' });
    mount();
    fireEvent.click(await screen.findByTestId('party-open-chat'));
    expect(await screen.findByTestId('chat-route')).toBeTruthy();
  });
});

describe('another day uses the weekday', () => {
  it('Sunday', async () => {
    h.week = { ...wk(), days: wk().days.map((d, i) => (i === 1 ? { ...d, state: 'in', city_id: 'c-lon', joined: 5 } : d)) };
    mount();
    await screen.findByTestId('party-poster-card');
    expect(q('h4')).toBe(`Meet dancers tonight`);
    fireEvent.click(screen.getByTestId('poster-more'));
    fireEvent.click(screen.getByTestId('poster-day-2026-12-13'));
    await waitFor(() => expect(q('h4')).toBe(`\u2713 You${RQ}re in Sunday${RQ}s chat`));
    expect(quiet()?.querySelector('.pq-pill')?.textContent).toBe('2 more to open');
  });
});

describe('errors replace the line', () => {
  it('join fails', async () => {
    h.join = { ok: false, error: 'boom' };
    mount();
    fireEvent.click(await screen.findByTestId('poster-join'));
    const e = await screen.findByTestId('party-week-error');
    expect(e.textContent).toBe('Could not join. Try again.');
    expect(e.getAttribute('role')).toBe('alert');
    expect(q('.pq-line')).toBeNull();
    expect(q('h4')).toBe('Meet dancers tonight');
    expect(screen.getByTestId('poster-join')).toBeTruthy();
  });
  it('leave fails', async () => {
    h.week = wk(IN(1));
    h.leave = { ok: false, error: 'boom' };
    mount();
    fireEvent.click(await screen.findByTestId('poster-leave'));
    expect((await screen.findByTestId('party-week-error')).textContent).toBe('Could not leave. Try again.');
    expect(quiet()?.querySelector('.pq-pill')?.textContent).toBe('Waiting for 7');
  });
});

describe('switch', () => {
  it('where="nights" with the flag on is the old card', async () => {
    vi.stubEnv('VITE_ENABLE_NIGHTS_POSTER_CARD', 'true');
    mount('nights');
    await screen.findByTestId('party-poster-card');
    expect(document.querySelector('.ppc')).toBeTruthy();
    expect(quiet()).toBeNull();
  });
  it('flag off is the old card', async () => {
    vi.stubEnv('VITE_ENABLE_HOME_QUIET', 'false');
    vi.stubEnv('VITE_ENABLE_NIGHTS_POSTER_CARD', 'true');
    mount();
    await screen.findByTestId('party-poster-card');
    expect(document.querySelector('.ppc')).toBeTruthy();
    expect(quiet()).toBeNull();
  });
  it('quiet shows the new row even with the poster flag off', async () => {
    mount();
    await screen.findByTestId('party-poster-card');
    expect(quiet()).toBeTruthy();
  });
  it('logged out is nothing', () => {
    setTestUser(null);
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}><MemoryRouter><PartyWeekPicker where="home" /></MemoryRouter></QueryClientProvider>,
    );
    expect(container.textContent).toBe('');
  });
});
