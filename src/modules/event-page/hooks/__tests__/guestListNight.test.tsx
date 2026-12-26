// @vitest-environment jsdom
/**
 * P738 B23, hook level: the guest list belongs to ONE night. The save, its rollback and live rows all
 * go to the night they are about, whatever night is on screen by then.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Row = Record<string, unknown>;
const h = vi.hoisted(() => ({
  rpc: vi.fn(),
  toast: vi.fn(),
  handlers: [] as ((p: { new: unknown }) => void)[],
  channels: 0,
}));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: h.toast }) }));
vi.mock('@/integrations/supabase/client', () => {
  const channel = {
    on: (_t: string, _f: unknown, cb: (p: { new: unknown }) => void) => { h.handlers.push(cb); return channel; },
    subscribe: () => channel,
  };
  return { supabase: { rpc: h.rpc, channel: () => { h.channels += 1; return channel; }, removeChannel: () => { h.handlers.length = 0; } } };
});

import { useEventGuestList } from '../useEventGuestList';
import { useGuestListRealtime } from '../useGuestListRealtime';
import { useSubmitGuestListEntry } from '../useSubmitGuestListEntry';

// The page may know a night by its legacy id; the read answers with the P5 id that live rows carry.
const P5: Record<string, string> = { 'legacy-A': 'p5-A', 'p5-B': 'p5-B' };
const NAMES: Record<string, string[]> = { 'legacy-A': ['Ana'], 'p5-B': ['Bea'] };
const list = (night: string) => ({
  enabled: true, cutoff_passed: false, config: {}, capacity_max: null, waitlist_enabled: null, spots_left: null,
  entries: NAMES[night].map((first_name) => ({ first_name, created_at: '2026-12-01T10:00:00Z', status: 'active' })),
  occurrence_p5_id: P5[night], night_date: '2027-01-09',
});
let answer: (args: Row) => Promise<unknown>;
const reads = () => h.rpc.mock.calls.filter(([n]) => n === 'get_event_guest_list');

beforeEach(() => {
  h.rpc.mockReset(); h.toast.mockReset(); h.handlers.length = 0; h.channels = 0;
  h.rpc.mockImplementation((name: string, args: Row) =>
    name === 'get_event_guest_list'
      ? Promise.resolve({ data: list(args.p_occurrence_id as string), error: null })
      : answer(args));
});
afterEach(cleanup);

const mount = (night: string | null) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  return renderHook(({ n }: { n: string | null }) => {
    useGuestListRealtime('e1', n);
    const { data } = useEventGuestList('e1', n);
    return { names: data?.entries.map((e) => e.first_name), submit: useSubmitGuestListEntry() };
  }, { wrapper, initialProps: { n: night } });
};
// React Query tells its readers on the next tick; without this a "nothing changed" check proves nothing.
const tick = () => new Promise((r) => setTimeout(r, 0));
const push = (row: Row) =>
  act(async () => { h.handlers[0]({ new: { id: 'r1', event_id: 'e1', created_at: '2026-12-02T10:00:00Z', status: 'active', ...row } }); await tick(); });

describe('live rows', () => {
  it.each([['legacy-A', 'p5-A', 'p5-B', 'Ana'], ['p5-B', 'p5-B', 'p5-A', 'Bea']])(
    'page night %s: only a row for that night joins the list', async (night, own, other, first) => {
      const { result } = mount(night);
      await waitFor(() => expect(result.current.names).toEqual([first]));
      await push({ first_name: 'Otto', occurrence_p5_id: other });
      expect(result.current.names).toEqual([first]);
      await push({ first_name: 'Olga', occurrence_p5_id: own });
      expect(result.current.names).toEqual([first, 'Olga']);
      await push({ first_name: first, occurrence_p5_id: other, deleted_at: '2026-12-02T10:00:00Z' });
      expect(result.current.names).toEqual([first, 'Olga']);
      await push({ first_name: first, occurrence_p5_id: own, deleted_at: '2026-12-02T10:00:00Z' });
      expect(result.current.names).toEqual(['Olga']);
    });

  it('a permanent name (no night) refetches instead of joining', async () => {
    const { result } = mount('legacy-A');
    await waitFor(() => expect(result.current.names).toEqual(['Ana']));
    expect(reads()).toHaveLength(1);
    await push({ first_name: 'Vip', occurrence_p5_id: null });
    await waitFor(() => expect(reads()).toHaveLength(2));
    expect(result.current.names).toEqual(['Ana']);
  });

  it('a night switch keeps one channel and follows the new night', async () => {
    const { result, rerender } = mount('legacy-A');
    await waitFor(() => expect(result.current.names).toEqual(['Ana']));
    rerender({ n: 'p5-B' });
    await waitFor(() => expect(result.current.names).toEqual(['Bea']));
    await push({ first_name: 'Olga', occurrence_p5_id: 'p5-B' });
    expect(result.current.names).toEqual(['Bea', 'Olga']);
    expect(h.channels).toBe(1);
    // A row for the night left behind: nothing now, but going back re-reads.
    await push({ first_name: 'Otto', occurrence_p5_id: 'p5-A' });
    expect(reads()).toHaveLength(2);
    rerender({ n: 'legacy-A' });
    await waitFor(() => expect(reads()).toHaveLength(3));
  });

  it('a read that predates the save cannot wipe the saved name', async () => {
    const { result } = mount('legacy-A');
    await waitFor(() => expect(result.current.names).toEqual(['Ana']));
    let settleSave: (v: unknown) => void = () => {};
    let settleRead: (v: unknown) => void = () => {};
    answer = () => new Promise((r) => { settleSave = r; });
    let done: Promise<unknown> = Promise.resolve();
    act(() => { done = result.current.submit.mutateAsync({ eventId: 'e1', occurrenceId: 'legacy-A', firstName: 'Zoe' }); });
    await waitFor(() => expect(result.current.names).toEqual(['Ana', 'Zoe']));
    h.rpc.mockImplementationOnce(() => new Promise((r) => { settleRead = r; }));
    await push({ first_name: 'Vip', occurrence_p5_id: null }); // starts the early read
    const after = { ...list('legacy-A') };
    after.entries = [...after.entries, { first_name: 'Zoe', created_at: '2026-12-02T10:00:00Z', status: 'active' }];
    h.rpc.mockImplementationOnce(() => Promise.resolve({ data: after, error: null }));
    await act(async () => { settleSave({ data: { ok: true, entry_id: 'x1', status: 'active' }, error: null }); await done; await tick(); });
    await act(async () => { settleRead({ data: list('legacy-A'), error: null }); await tick(); });
    expect(result.current.names).toEqual(['Ana', 'Zoe']);
  });
});

it('night unknown: nothing is asked', async () => {
  mount(null);
  await act(async () => {});
  expect(h.rpc).not.toHaveBeenCalled();
});

it.each([
  ['the call fails', { data: null, error: new Error('Failed to fetch') }, 'Something went wrong'],
  ['the server refuses', { data: { ok: false, reason: 'capacity_full' }, error: null }, 'The guest list is full'],
])('%s after switching night: the ORIGINAL night rolls back', async (_n, reply, title) => {
  let settle: (v: unknown) => void = () => {};
  answer = () => new Promise((r) => { settle = r; });
  const { result, rerender } = mount('legacy-A');
  await waitFor(() => expect(result.current.names).toEqual(['Ana']));
  let done: Promise<unknown> = Promise.resolve();
  act(() => { done = result.current.submit.mutateAsync({ eventId: 'e1', occurrenceId: 'legacy-A', firstName: 'Zoe' }).catch(() => {}); });
  await waitFor(() => expect(result.current.names).toEqual(['Ana', 'Zoe']));
  rerender({ n: 'p5-B' });
  await waitFor(() => expect(result.current.names).toEqual(['Bea']));
  await act(async () => { settle(reply); await done; await tick(); });
  expect(result.current.names).toEqual(['Bea']);
  expect(h.toast).toHaveBeenCalledWith(expect.objectContaining({ title }));
  rerender({ n: 'legacy-A' });
  expect(result.current.names).toEqual(['Ana']);
});

it.each([
  ['night_not_found', /find this night/], ['cancelled', /cancelled/], ['past', /is over/],
])('refusal %s shows its own message', async (reason, title) => {
  answer = () => Promise.resolve({ data: { ok: false, reason }, error: null });
  const { result } = mount('p5-B');
  await waitFor(() => expect(result.current.names).toEqual(['Bea']));
  await act(async () => { await result.current.submit.mutateAsync({ eventId: 'e1', occurrenceId: 'p5-B', firstName: 'Zoe' }); });
  expect(h.toast).toHaveBeenCalledWith(expect.objectContaining({ title: expect.stringMatching(title) }));
  expect(result.current.names).toEqual(['Bea']);
});
