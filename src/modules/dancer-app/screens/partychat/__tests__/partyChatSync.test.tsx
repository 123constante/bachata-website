// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';

const h = vi.hoisted(() => ({ calls: [] as { fn: string; args?: Record<string, unknown> }[], rpc: null as unknown as (fn: string, a?: Record<string, unknown>) => unknown, report: vi.fn() }));
vi.mock('@/integrations/supabase/rpcLoose', () => ({ rpcLoose: async (fn: string, args?: Record<string, unknown>) => { h.calls.push({ fn, args }); return h.rpc(fn, args); } }));
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: h.report }));
import { backoffMs, callSync, usePartyChatSync, type SyncHandlers, type SyncUpdate } from '../partyChatSync';

const CHAT = { id: 'c1', city_name: 'London', party_date: '2026-12-10', closes_at: null, state: 'open' };
const m = (id: string, at: string) => ({ id, kind: 'user', profile_id: 'p', display_name: 'Ana', avatar_url: null, body: id, created_at: at, mine: false });
const ok = (over: Record<string, unknown> = {}) => ({ data: { ok: true, chat: CHAT, snapshot: false, messages: [], removed_ids: [], has_older: false, more_since: false, cursor: 'cur-1', member_count: 3, members_version: 'v1', next_poll_ms: 4000, ...over }, error: null });
const MISSING = { data: null, error: { message: 'Could not find the function public.get_party_chat_sync_v1', code: 'PGRST202' } };
const sinceOf = (i: number) => h.calls.filter((c) => c.fn === 'get_party_chat_sync_v1')[i]?.args?.p_since;
const count = (fn: string) => h.calls.filter((c) => c.fn === fn).length;

let updates: SyncUpdate[];
let hs: SyncHandlers & { notMember: ReturnType<typeof vi.fn>; paused: ReturnType<typeof vi.fn>; errors: ReturnType<typeof vi.fn> };
const mount = () => renderHook(() => usePartyChatSync('c1', hs));
const run = async (ms: number) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };
const setHidden = (v: boolean) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); };

beforeEach(() => {
  vi.useFakeTimers();
  h.calls = []; h.report.mockClear();
  updates = [];
  const notMember = vi.fn(); const paused = vi.fn(); const errors = vi.fn();
  hs = { onUpdate: (u) => updates.push(u), onNotMember: notMember, onPaused: paused, onError: errors, notMember, paused, errors };
  setHidden(false);
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); setHidden(false); });

describe('usePartyChatSync', () => {
  it('first call has no cursor, later calls send the cursor from the last answer', async () => {
    let n = 0;
    h.rpc = () => ok({ cursor: `cur-${++n}` });
    mount();
    await run(0);
    expect(sinceOf(0)).toBeNull();
    await run(4500);
    expect(sinceOf(1)).toBe('cur-1');
    await run(4500);
    expect(sinceOf(2)).toBe('cur-2');
    expect(updates.length).toBeGreaterThanOrEqual(3);
    expect(updates[0].messages).toEqual([]);
    expect(count('get_party_chat_v1')).toBe(0);
  });

  it('parses messages, removed ids and members_version into the update', async () => {
    h.rpc = () => ok({ messages: [m('a', '2026-12-10T10:00:00Z')], removed_ids: ['x', 5], has_older: true, members_version: 'abc' });
    mount();
    await run(0);
    expect(updates[0].messages.map((x) => x.id)).toEqual(['a']);
    expect(updates[0].removedIds).toEqual(['x']);
    expect(updates[0].hasOlder).toBe(true);
    expect(updates[0].membersVersion).toBe('abc');
    expect(updates[0].legacy).toBe(false);
  });

  it('more_since polls again at once, ignoring next_poll_ms', async () => {
    let n = 0;
    h.rpc = () => { n += 1; return n === 1 ? ok({ more_since: true, cursor: 'p1', next_poll_ms: 30000 }) : ok({ cursor: 'p2', next_poll_ms: 30000 }); };
    mount();
    await run(10);
    expect(count('get_party_chat_sync_v1')).toBe(2);
    expect(sinceOf(1)).toBe('p1');
    await run(20000);
    expect(count('get_party_chat_sync_v1')).toBe(2);
    await run(11000);
    expect(count('get_party_chat_sync_v1')).toBe(3);
  });

  it('next_poll_ms 0 (chat closed) stops polling for good', async () => {
    h.rpc = () => ok({ next_poll_ms: 0, chat: { ...CHAT, state: 'closed' } });
    const { result } = mount();
    await run(0);
    await run(120000);
    expect(count('get_party_chat_sync_v1')).toBe(1);
    expect(updates[0].chat.state).toBe('closed');
    act(() => result.current.pollNow());
    await run(10);
    expect(count('get_party_chat_sync_v1')).toBe(1);
  });

  it('not_member stops polling and tells the screen', async () => {
    h.rpc = () => ({ data: { ok: false, error: 'not_member' }, error: null });
    mount();
    await run(0);
    await run(120000);
    expect(count('get_party_chat_sync_v1')).toBe(1);
    expect(hs.notMember).toHaveBeenCalledTimes(1);
  });

  it('paused: calm callback, slow retry, clears when the chat is back', async () => {
    let back = false;
    h.rpc = () => (back ? ok() : { data: { ok: false, error: 'paused' }, error: null });
    mount();
    await run(0);
    expect(hs.paused).toHaveBeenLastCalledWith(true);
    await run(30000);
    expect(count('get_party_chat_sync_v1')).toBe(1);
    back = true;
    await run(40000); // the retry lands 51-69s after the first call
    expect(count('get_party_chat_sync_v1')).toBeGreaterThanOrEqual(2);
    expect(hs.paused).toHaveBeenLastCalledWith(false);
    expect(hs.errors).not.toHaveBeenCalled();
  });

  it('errors back off exponentially (capped), and one success resets it', async () => {
    let fail = true;
    h.rpc = () => (fail ? { data: null, error: { message: 'boom' } } : ok());
    mount();
    await run(0);
    expect(count('get_party_chat_sync_v1')).toBe(1);
    await run(4000); // 1st backoff is 3.75-6.25s: not yet guaranteed
    await run(3000);
    expect(count('get_party_chat_sync_v1')).toBe(2);
    await run(7500); // 2nd backoff is 7.5-12.5s
    await run(5100);
    expect(count('get_party_chat_sync_v1')).toBe(3);
    await run(300000);
    const calls = count('get_party_chat_sync_v1');
    expect(calls).toBeLessThan(3 + 300000 / 45000 + 2); // later gaps are 45-75s
    expect(hs.errors).toHaveBeenCalledWith(1);
    expect(hs.errors.mock.calls.length).toBe(calls);
    fail = false;
    await run(80000);
    expect(updates.length).toBeGreaterThan(0);
  });

  it('backoffMs: doubles, jitter +-25%, cap near 60s', () => {
    expect(backoffMs(1, () => 0.5)).toBe(5000);
    expect(backoffMs(2, () => 0.5)).toBe(10000);
    expect(backoffMs(3, () => 0.5)).toBe(20000);
    expect(backoffMs(4, () => 0.5)).toBe(40000);
    expect(backoffMs(5, () => 0.5)).toBe(60000);
    expect(backoffMs(50, () => 0.5)).toBe(60000);
    expect(backoffMs(2, () => 0)).toBe(7500);
    expect(backoffMs(2, () => 1)).toBe(12500);
    expect(backoffMs(50, () => 1)).toBeLessThanOrEqual(75000);
  });

  it('reports a failing poll to the error reporter, rate limited', async () => {
    h.rpc = () => ({ data: null, error: { message: 'boom' } });
    mount();
    await run(600000);
    expect(h.report).toHaveBeenCalled();
    expect(h.report.mock.calls.length).toBeLessThanOrEqual(11); // at most one per minute over ten minutes (+ the first)
    expect(h.report.mock.calls[0][1]).toBe('error');
  });

  it('a database without get_party_chat_sync_v1 falls back to get_party_chat_v1 every 5s', async () => {
    h.rpc = (fn) => (fn === 'get_party_chat_sync_v1' ? MISSING : { data: { ok: true, chat: CHAT, messages: [m('a', '2026-12-10T10:00:00Z')], has_more: true }, error: null });
    mount();
    await run(0);
    expect(count('get_party_chat_sync_v1')).toBe(1);
    expect(count('get_party_chat_v1')).toBe(1);
    expect(updates[0]).toMatchObject({ legacy: true, hasOlder: true, membersVersion: null });
    await run(5100);
    expect(count('get_party_chat_v1')).toBe(2);
    expect(count('get_party_chat_sync_v1')).toBe(1); // never probed again
    expect(hs.errors).not.toHaveBeenCalled();
  });

  it('callSync treats PGRST202, 42883 and "does not exist" as missing, other errors as errors', async () => {
    h.rpc = () => ({ data: null, error: { message: 'x', code: '42883' } });
    expect((await callSync('c1', null)).kind).toBe('missing');
    h.rpc = () => ({ data: null, error: { message: 'function public.get_party_chat_sync_v1(uuid, timestamp with time zone) does not exist' } });
    expect((await callSync('c1', null)).kind).toBe('missing');
    h.rpc = () => ({ data: null, error: { message: 'timeout', code: '57014' } });
    expect((await callSync('c1', null)).kind).toBe('error');
    h.rpc = () => ({ data: { ok: true, chat: CHAT }, error: null }); // no cursor
    expect((await callSync('c1', null)).kind).toBe('error');
  });

  it('hidden tab pauses polling; becoming visible does one immediate sync and resumes', async () => {
    h.rpc = () => ok();
    mount();
    await run(0);
    expect(count('get_party_chat_sync_v1')).toBe(1);
    setHidden(true);
    await run(120000);
    expect(count('get_party_chat_sync_v1')).toBe(1);
    setHidden(false);
    await run(10);
    expect(count('get_party_chat_sync_v1')).toBe(2);
    await run(4500);
    expect(count('get_party_chat_sync_v1')).toBe(3);
  });

  it('in-flight guard: a tick while a call is pending does not start a second one', async () => {
    let release: () => void = () => {};
    let n = 0;
    h.rpc = () => { n += 1; if (n === 1) return new Promise((res) => { release = () => res(ok()); }); return ok(); };
    const { result } = mount();
    await run(0);
    act(() => result.current.pollNow());
    setHidden(false);
    await run(60000);
    expect(count('get_party_chat_sync_v1')).toBe(1);
    await act(async () => { release(); });
    await run(10); // the queued request runs once after the first one lands
    expect(count('get_party_chat_sync_v1')).toBe(2);
  });

  it('unmount stops the loop', async () => {
    h.rpc = () => ok();
    const { unmount } = mount();
    await run(0);
    unmount();
    await run(120000);
    expect(count('get_party_chat_sync_v1')).toBe(1);
  });
});
