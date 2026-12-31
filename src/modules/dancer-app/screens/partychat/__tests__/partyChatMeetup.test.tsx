// @vitest-environment jsdom
/** The meet-up inside the real chat screen: where a "Where?" post stands, what is kept, and which night is read. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const h = vi.hoisted(() => ({ calls: [] as [string, Record<string, unknown>][], date: '', msgs: [] as unknown[], older: false, saveDown: false, plan: null as null | { message?: string } }));
vi.mock('@/integrations/supabase/client', () => {
  const ch = { on: () => ch, subscribe: () => ch, track: async () => 'ok', presenceState: () => ({}) };
  return { supabase: { channel: () => ch, removeChannel: async () => 'ok' } };
});
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: React.ReactNode }) => children }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string, args: Record<string, unknown>) => {
    h.calls.push([fn, args]);
    const place = { id: 'pl', text: 'Bar Salsa', by: 'Maya', count: 2, faces: [], agreed: false, mine: false, reported: false };
    const meetup = {
      ok: true, joined: true, my_places_left: 3, parties: [], options: [{ id: 'after', label: 'After-party', count: 3, faces: [], on: true }],
      wheres: [{ id: 'w', option_id: 'after', label: 'After-party', message_id: 'mw', picked: true, plan_place_id: h.plan ? 'pl' : null, plan_message_id: h.plan?.message, places: [place] }],
    };
    if (fn === 'get_party_chat_sync_v1') return { data: { ok: true, chat: { id: 'c1', city_id: 'c-lon', city_name: 'London', party_date: h.date, closes_at: null, state: 'open' }, messages: h.msgs, removed_ids: [], has_older: h.older, more_since: false, cursor: 'x', next_poll_ms: 60000 }, error: null };
    if (fn === 'get_party_meetup_v1') return { data: meetup, error: null };
    if (h.saveDown && /place|post_party/.test(fn)) return { data: null, error: { message: 'Failed to fetch' } };
    return { data: { ok: true, already: false, meetup }, error: null };
  },
}));
import { addDaysToKey, londonTodayKey } from '@/lib/londonDate';
import { PartyChatRoute } from '../PartyChatScreen';

const msg = (id: string, body: string, min: number, by: string | null = 'p') => ({ id, profile_id: by, display_name: by && 'Ana', avatar_url: null, body, created_at: new Date(Date.now() - min * 60000).toISOString(), mine: false });
const ASK = '4 of you want After-party. Where?';
const open = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={['/app/party-chat/c1']}><Routes><Route path="/app/party-chat/:chatId" element={<PartyChatRoute />} /></Routes></MemoryRouter>
  </QueryClientProvider>,
);
const value = (id: string) => (screen.getByTestId(id) as HTMLInputElement).value;
const before = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

beforeEach(() => {
  vi.stubEnv('VITE_ENABLE_PARTY_CHAT', 'true');
  window.sessionStorage.clear();
  Object.assign(h, { calls: [], date: londonTodayKey(), older: false, saveDown: false, plan: null, msgs: [msg('a', 'first', 9), msg('mw', ASK, 6, null), msg('b', 'last', 3)] });
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

describe('meet-up in the chat screen', () => {
  it('a Where post stands in place of its message, between the messages around it', async () => {
    open();
    const post = await screen.findByTestId('meet-post-w');
    expect(post.textContent).toContain(ASK);
    expect(screen.getAllByText(/of you want After-party/)).toHaveLength(1);
    expect(before(screen.getByText('first'), post) && before(post, screen.getByText('last'))).toBe(true);
  });
  it('its message is on an earlier page: the post stands above the loaded messages, once', async () => {
    h.older = true;
    h.msgs = [msg('b', 'last', 3)];
    open();
    const post = await screen.findByTestId('meet-post-w');
    expect(before(post, screen.getByText('last'))).toBe(true);
    expect(screen.getAllByTestId('meet-post-w')).toHaveLength(1);
  });
  const PLAIN = 'Plan set: After-party at Bar Salsa';
  const planned = () => [msg('mw', ASK, 9, null), msg('a', 'between', 6), msg('mp', PLAIN, 4, null), msg('b', 'last', 3)];
  it('PLAN SET takes the place of its own post, among newer messages, and is said once', async () => {
    Object.assign(h, { plan: { message: 'mp' }, msgs: planned() });
    open();
    const plan = await screen.findByTestId('meet-plan');
    expect(before(screen.getByText('between'), plan) && before(plan, screen.getByText('last'))).toBe(true);
    expect(screen.getAllByTestId('meet-plan')).toHaveLength(1);
    expect(screen.queryByText(PLAIN)).toBeNull();
  });
  it('a reply without the post\u2019s id keeps PLAN SET under the "Where?" post', async () => {
    Object.assign(h, { plan: {}, msgs: planned() });
    open();
    const plan = await screen.findByTestId('meet-plan');
    expect(screen.getByTestId('meet-post-w').contains(plan)).toBe(true);
    expect(screen.getByText(PLAIN)).toBeTruthy();
  });
  it('a half-typed place and message survive a failed save and leaving the screen', async () => {
    h.saveDown = true;
    const first = open();
    fireEvent.change(await screen.findByTestId('meet-place-input'), { target: { value: 'Outside the tube' } });
    fireEvent.change(screen.getByTestId('party-chat-input'), { target: { value: 'Anyone near Soho?' } });
    fireEvent.click(screen.getByTestId('meet-place-add'));
    await screen.findByRole('alert');
    expect(value('meet-place-input')).toBe('Outside the tube');
    fireEvent.click(screen.getByTestId('party-chat-send'));
    await waitFor(() => expect(h.calls.some(([f]) => f === 'post_party_chat_message_v1')).toBe(true));
    first.unmount();
    open();
    await screen.findByTestId('meet-place-input');
    expect(value('meet-place-input')).toBe('Outside the tube');
    expect(value('party-chat-input')).toBe('Anyone near Soho?');
  });
  it('past midnight: the card is read for the chat\u2019s own night, not today, and still says tonight', async () => {
    h.date = addDaysToKey(londonTodayKey(), -1);
    open();
    expect(await screen.findByText('What are you up for tonight?')).toBeTruthy();
    const reads = h.calls.filter(([f]) => f === 'get_party_meetup_v1');
    expect(reads.length).toBeGreaterThan(0);
    for (const [, a] of reads) expect(a).toEqual({ p_city_id: 'c-lon', p_party_date: h.date });
  });
});
