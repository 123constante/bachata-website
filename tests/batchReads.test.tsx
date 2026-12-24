// @vitest-environment jsdom
/** Screens read in batches: one request for many items, the same result, one bad item leaves the rest. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement, type ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ calls: [] as { fn: string; args: Record<string, unknown> }[], reply: (() => null) as (fn: string, a: Record<string, unknown>) => unknown }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: async (fn: string, args: Record<string, unknown>) => { h.calls.push({ fn, args }); return h.reply(fn, args); } },
}));

import { batchLoader } from '@/lib/batchRpc';
import { fetchIsManaged, fetchOrganiserInvites } from '@/modules/admin-organisers/adminApi';
import { fetchFestivalNight } from '@/pages/festivalHubNights';
import { fetchNightCountBatched } from '@/modules/organiser/p3/dash/pastNights';
import { fetchRaffleNightsBatched } from '@/modules/organiser/p3/events/raffle/raffleApi';
import { fetchDateDetailBatched, fetchOccurrenceProgrammeBatched } from '@/modules/organiser/shared/selfServeApi';
import { repeatRuleQueryKey, useEndingSeries } from '@/modules/organiser/p3/r4/MatchStates';
import { eventWorkspaceQueryKey } from '@/modules/organiser/shared/runCommands';
import { BATCHES } from './helpers/batchRpcFake';

const BAD = 'bad';
const err = { code: '42501', message: 'permission_denied', details: null, hint: null };
/** A batch answer in order: the item whose ids mention `bad` fails, the rest get `data`. */
const answer = (data: (item: unknown) => unknown) => (fn: string, args: Record<string, unknown>) => ({
  data: BATCHES[fn].items(args).map((item) => (JSON.stringify(item).includes(BAD)
    ? { ...BATCHES[fn].echo(item), ok: false, error: err }
    : { ...BATCHES[fn].echo(item), ok: true, data: data(item) })),
  error: null,
});
const only = () => { expect(h.calls).toHaveLength(1); return h.calls[0]; };

beforeEach(() => { h.calls = []; });

describe('batchLoader', () => {
  it('splits at the cap, asks once for a repeated key, and fails every load when the call fails', async () => {
    const sent: string[][] = [];
    const load = batchLoader<string>(2, async (keys) => { sent.push(keys); return { data: keys.map((k) => ({ ok: true, data: k })), error: null }; });
    expect(await Promise.all(['a', 'b', 'c', 'a'].map(load))).toEqual(['a', 'b', 'c', 'a']);
    expect(sent).toEqual([['a', 'b'], ['c']]);
    const down = batchLoader<string>(10, async () => ({ data: null, error: err }));
    const out = await Promise.allSettled([down('a'), down('b')]);
    expect(out.map((o) => (o as PromiseRejectedResult).reason)).toEqual([err, err]);
  });
});

describe('one request for many items, one failing item leaves the others', () => {
  it('admin ownership and invites', async () => {
    h.reply = answer(() => ({ is_managed: true }));
    const own = await Promise.allSettled(['o1', BAD, 'o3'].map(fetchIsManaged));
    expect(only().fn).toBe('admin_organiser_ownership_batch_v1');
    expect(own.map((o) => o.status)).toEqual(['fulfilled', 'rejected', 'fulfilled']);
    expect((own[0] as PromiseFulfilledResult<boolean>).value).toBe(true);
    h.calls = [];
    h.reply = answer(() => []);
    const inv = await Promise.allSettled(['o1', BAD].map(fetchOrganiserInvites));
    expect(only().fn).toBe('admin_organiser_invites_batch_v1');
    expect(inv.map((o) => o.status)).toEqual(['fulfilled', 'rejected']);
  });

  it('raffle nights (50 per call) and door counts', async () => {
    h.reply = answer(() => ({ ok: false, reason: 'not_authorised' }));
    await Promise.all(Array.from({ length: 51 }, (_, i) => fetchRaffleNightsBatched(`s${i}`)));
    expect(h.calls.map((c) => (c.args.p_series_ids as string[]).length)).toEqual([50, 1]);
    h.calls = [];
    h.reply = answer(() => ({ result: 'ok', in_count: 3, total_count: 5 }));
    const out = await Promise.allSettled([fetchNightCountBatched('s', 'n1'), fetchNightCountBatched('s', BAD)]);
    expect(only().fn).toBe('ticket_door_counts_batch_v1');
    expect((out[0] as PromiseFulfilledResult<unknown>).value).toEqual({ cameIn: 3, ticketsSold: 5 });
    expect((out[1] as PromiseRejectedResult).reason.name).toBe('SignedOutError');
  });

  it('event views: festivals as anon, organiser dates in their own call', async () => {
    h.reply = answer(() => ({ occurrence_id: 'occ', event: { lifecycle_status: 'live' } }));
    const out = await Promise.allSettled([fetchFestivalNight('f1'), fetchFestivalNight(BAD), fetchDateDetailBatched('d1'), fetchDateDetailBatched(BAD)]);
    expect(h.calls.map((c) => [c.fn, (c.args.p_targets as unknown[]).length, (c.args.p_viewer as { role: string }).role]))
      .toEqual([['event_view_batch_p5', 2, 'anon'], ['event_view_batch_p5', 2, 'organiser']]);
    expect(out.map((o) => o.status)).toEqual(['fulfilled', 'rejected', 'fulfilled', 'rejected']);
  });

  it('later-date programmes', async () => {
    h.reply = answer(() => ({ occurrence_id: 'x', version: 1, editable: false, sessions: [] }));
    const out = await Promise.allSettled(['d1', BAD].map(fetchOccurrenceProgrammeBatched));
    expect(only().fn).toBe('organiser_occurrence_programmes_batch_v1');
    expect(out[1].status).toBe('rejected');
  });
});

describe('the Keep it going list', () => {
  const run = (ids: string[], on = true) => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: qc }, children);
    return { qc, ...renderHook(() => useEndingSeries(ids, on), { wrapper }) };
  };
  const rule = { mode: 'weekly', weekdays: [4], interval: 1, end: { kind: 'until_date', date: '2099-01-01' } };
  const reply = (fn: string, args: Record<string, unknown>) => ({
    data: (args.p_series_ids as string[]).map((id) => (id === BAD ? { id, ok: false, error: err } : { id, ok: true, data: { recurrence_rule: rule } })),
    error: null,
  });
  const IDS = ['s1', BAD, 's3'];

  it('one read for all; the refused series is left out; a workspace reload reads it again', async () => {
    h.reply = reply;
    const r = run(IDS);
    await waitFor(() => expect([...r.result.current]).toEqual(['s1', 's3']));
    expect(only().fn).toBe('organiser_series_repeat_rules_batch_v1');
    expect(repeatRuleQueryKey('s1').slice(0, 2)).toEqual([...eventWorkspaceQueryKey('s1')]);
    await r.qc.invalidateQueries({ queryKey: eventWorkspaceQueryKey('s1') });
    expect(h.calls[1].args.p_series_ids).toEqual(['s1']);
  });

  it('no ids, or switched off: no request', async () => {
    h.reply = reply;
    run([]);
    run(IDS, false);
    await new Promise((r) => setTimeout(r, 10));
    expect(h.calls).toEqual([]);
  });
});
