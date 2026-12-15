// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const h = vi.hoisted(() => ({ partyDate: '' as string, members: { data: [] as unknown, error: null as unknown } }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({
  rpcLoose: async (fn: string) => {
    if (fn === 'get_party_chat_sync_v1') return { data: null, error: { message: 'Could not find the function public.get_party_chat_sync_v1', code: 'PGRST202' } };
    if (fn === 'get_party_chat_v1') return { data: { ok: true, chat: { id: 'c1', city_name: 'London', party_date: h.partyDate, closes_at: null, state: 'open' }, messages: [{ id: 'a', profile_id: 'p1', display_name: 'Ana', avatar_url: null, body: 'hi', created_at: '2026-11-23T10:00:00Z', mine: false }, { id: 'b', profile_id: 'me', display_name: 'Me', avatar_url: null, body: 'yo', created_at: '2026-11-23T12:00:00Z', mine: true }], has_more: false }, error: null };
    if (fn === 'get_party_chat_members_v1') return h.members;
    return { data: { ok: true }, error: null };
  },
}));
vi.mock('@/integrations/supabase/client', () => {
  const ch = { on: () => ch, subscribe: () => ch, track: async () => 'ok', presenceState: () => ({}) };
  return { supabase: { channel: () => ch, removeChannel: async () => 'ok' } };
});
vi.mock('@/components/auth/AuthGuard', () => ({ AuthGuard: ({ children }: { children: React.ReactNode }) => children }));
import { PartyChatRoute } from '../PartyChatScreen';
import { PartyChatStrip, peopleLine } from '../PartyChatPeople';
import { addDaysToKey, londonTodayKey } from '@/lib/londonDate';
import { parseMembers } from '../usePartyChatPeople';

const mem = (id: string, name: string, joined: string, role: string | null = null) => ({ profile_id: id, first_name: name, avatar_url: null, role, joined_at: joined, is_me: false });
const qcTest = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const open = () => render(<QueryClientProvider client={qcTest}><MemoryRouter initialEntries={['/account/party-chat/c1']}><Routes><Route path="/account/party-chat/:chatId" element={<PartyChatRoute />} /><Route path="/dancers/:id" element={<p>PROFILE</p>} /></Routes></MemoryRouter></QueryClientProvider>);
beforeEach(() => { h.partyDate = londonTodayKey(); });
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

describe('party chat people', () => {
  it('parseMembers drops junk and unknown roles', () => {
    expect(parseMembers(null)).toEqual([]);
    expect(parseMembers([{ profile_id: 1 }, mem('x', 'X', '2026-11-23T09:00:00Z', 'boss')])[0].top_role).toBeNull();
  });
  it('parseMembers reads the real RPC shape {ok, members} with role and is_me', () => {
    const r = parseMembers({ ok: true, members: [{ ...mem('p1', 'Ana', '2026-11-23T09:00:00Z', 'organiser'), is_me: true }] });
    expect(r).toHaveLength(1);
    expect(r[0].top_role).toBe('organiser');
    expect(r[0].is_me).toBe(true);
    expect(parseMembers({ ok: false, error: 'not_member' })).toEqual([]);
  });
  it('strip, sheet, one badge, row opens profile; keep-list intact', async () => {
    vi.stubEnv('VITE_ENABLE_PARTY_CHAT', 'true');
    h.members = { data: [mem('p1', 'Ana', '2026-11-23T09:00:00Z', 'dj'), mem('me', 'Me', '2026-11-23T09:30:00Z'), mem('p3', 'Zed', '2026-11-23T11:00:00Z')], error: null };
    open();
    expect((await screen.findByTestId('party-chat-strip-count')).textContent).toBe('3 here tonight');
    expect(screen.getByTestId('party-chat-notice').textContent).toBe('Admin can read this chat to keep it safe.');
    expect(screen.getAllByTestId('party-chat-join').map((e) => e.textContent)).toEqual(['Zed joined the chat']);
    fireEvent.click(screen.getByTestId('party-chat-strip'));
    expect(await screen.findByText(/Others/)).toBeTruthy();
    expect(screen.getAllByTestId('party-chat-badge').map((e) => e.textContent)).toEqual(['DJ']);
    fireEvent.click(screen.getAllByTestId('party-chat-person')[0]);
    await screen.findByText('PROFILE');
  });
  it('real RPC shape {ok, members}: own join line skipped via is_me, others shown', async () => {
    vi.stubEnv('VITE_ENABLE_PARTY_CHAT', 'true');
    h.members = { data: { ok: true, members: [mem('p1', 'Ana', '2026-11-23T09:00:00Z', 'dj'), { ...mem('me', 'Me', '2026-11-23T11:30:00Z'), is_me: true }, mem('p3', 'Zed', '2026-11-23T11:00:00Z')] }, error: null };
    open();
    expect((await screen.findByTestId('party-chat-strip-count')).textContent).toBe('3 here tonight');
    expect(screen.getAllByTestId('party-chat-join').map((e) => e.textContent)).toEqual(['Zed joined the chat']);
  });
  it('RPC error: no strip, chat still works', async () => {
    vi.stubEnv('VITE_ENABLE_PARTY_CHAT', 'true');
    h.members = { data: null, error: { message: 'x' } };
    open();
    await screen.findByTestId('party-chat-input');
    await waitFor(() => expect(screen.queryByTestId('party-chat-strip')).toBeNull());
  });
});

describe('peopleLine', () => {
  const today = '2026-12-01';
  it.each([
    [today, '9 here tonight'],
    ['2026-12-02', '9 in for Wednesday 2 December'],
    ['2026-12-04', '9 in for Friday 4 December'],
    ['2026-11-30', '9 in for last night'],
    [null, '9 here tonight'],
    ['garbage', '9 here tonight'],
  ])('%s', (d, out) => { expect(peopleLine(9, d, today)).toBe(out); });
  it('strip with a future partyDate names the day, not tonight', () => {
    const d = addDaysToKey(londonTodayKey(), 3);
    render(<PartyChatStrip members={[{ profile_id: 'p', first_name: 'A', avatar_url: null, top_role: null, joined_at: '', is_me: false } as never]} online={new Set()} partyDate={d} onOpen={() => {}} />);
    const t = screen.getByTestId('party-chat-strip-count').textContent ?? '';
    expect(t).toMatch(/^1 in for \w+day \d+ \w+$/);
    expect(t).not.toContain('tonight');
  });
});
