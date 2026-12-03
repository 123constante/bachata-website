// @vitest-environment jsdom
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { createElement, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a), from: vi.fn() } }));

import { flags } from '@/lib/featureFlags';
import { declineRefundRequest, fetchRefundRequests } from '../requestsApi';
import { useRefundRequests } from '../data';

const READ = 'organiser_refund_requests_' + 'v1';
const DECLINE = 'decline_ticket_refund_request_' + 'v1';

const row = (id: string, at: string, extra: Record<string, unknown> = {}) => ({
  request_id: id, order_id: `o-${id}`, buyer_name: 'Ana', ticket_label: 'Party', quantity: 2,
  amount_pence: 1500, currency: 'gbp', night_date: '2026-12-12', asked_at: at, ...extra,
});
const ok = (requests: unknown[]) => ({ data: { ok: true, requests }, error: null });

const wrapper = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client: qc }, children);
};

beforeEach(() => rpc.mockReset());

describe('fetchRefundRequests', () => {
  it.each([
    ['empty list', ok([]), []],
    ['missing requests key', { data: { ok: true }, error: null }, []],
    ['not_allowed = none, no throw', { data: { ok: false, reason: 'not_allowed' }, error: null }, []],
  ] as const)('%s', async (_n, reply, want) => {
    rpc.mockResolvedValueOnce(reply);
    await expect(fetchRefundRequests('n1')).resolves.toEqual(want);
    expect(rpc).toHaveBeenCalledWith(READ, { p_occurrence_id: 'n1' });
  });

  it.each([
    ['other refusal', { data: { ok: false, reason: 'boom' }, error: null }],
    ['transport error', { data: null, error: { message: 'down' } }],
  ] as const)('%s throws', async (_n, reply) => {
    rpc.mockResolvedValueOnce(reply);
    await expect(fetchRefundRequests('n1')).rejects.toBeTruthy();
  });

  it.each([
    ['null buyer_name', { buyer_name: null }, { buyerName: 'A dancer' }],
    ['blank buyer_name', { buyer_name: '  ' }, { buyerName: 'A dancer' }],
    ['garbage amount', { amount_pence: 'abc' }, { amountPence: 0 }],
    ['NaN amount', { amount_pence: Number.NaN }, { amountPence: 0 }],
    ['missing quantity', { quantity: undefined }, { quantity: 0 }],
    ['null ticket_label', { ticket_label: null }, { ticketLabel: '' }],
    ['unknown key ignored', { surprise: 1 }, { buyerName: 'Ana', amountPence: 1500, quantity: 2 }],
  ] as const)('parses %s', async (_n, extra, want) => {
    rpc.mockResolvedValueOnce(ok([row('r1', '2026-12-01T10:00:00Z', extra)]));
    const [r] = await fetchRefundRequests('n1');
    expect(r).toMatchObject(want);
    expect(r).not.toHaveProperty('surprise');
  });
});

describe('declineRefundRequest', () => {
  it.each([
    ['ok', () => Promise.resolve({ data: { ok: true, status: 'declined' }, error: null }), { ok: true }],
    ['not_open', () => Promise.resolve({ data: { ok: false, reason: 'not_open', status: 'declined' }, error: null }), { ok: false, reason: 'not_open' }],
    ['not_allowed', () => Promise.resolve({ data: { ok: false, reason: 'not_allowed' }, error: null }), { ok: false, reason: 'not_allowed' }],
    ['network (error)', () => Promise.resolve({ data: null, error: { message: 'x' } }), { ok: false, reason: 'network' }],
    ['network (throw)', () => Promise.reject(new TypeError('Failed to fetch')), { ok: false, reason: 'network' }],
  ] as const)('%s', async (_n, reply, want) => {
    rpc.mockImplementationOnce(reply);
    await expect(declineRefundRequest('q1')).resolves.toEqual(want);
    expect(rpc).toHaveBeenCalledWith(DECLINE, { p_request_id: 'q1' });
  });
});

describe('useRefundRequests', () => {
  it('3 requests across 2 nights merge, sorted by asked_at', async () => {
    rpc.mockImplementation((_fn: string, a?: { p_occurrence_id?: string }) =>
      Promise.resolve(a?.p_occurrence_id === 'n1'
        ? ok([row('a', '2026-12-01T12:00:00Z'), row('c', '2026-12-03T09:00:00Z')])
        : ok([row('b', '2026-12-02T08:00:00Z', { night_date: '2026-12-19' })])));
    const { result } = renderHook(() => useRefundRequests(['n1', 'n2'], true), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((r) => r.requestId)).toEqual(['a', 'b', 'c']);
    expect(rpc.mock.calls.filter((c) => c[0] === READ)).toHaveLength(2);
  });

  it('reads at most 3 nights', async () => {
    rpc.mockResolvedValue(ok([]));
    const { result } = renderHook(() => useRefundRequests(['n1', 'n2', 'n3', 'n4'], true), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(rpc.mock.calls.filter((c) => c[0] === READ)).toHaveLength(3);
  });

  it.each([
    ['flag ticketOrdersV2 off', flags.ticketOrdersV2],
    ['enabled false', false],
  ])('%s = no rpc call', async (_n, enabled) => {
    expect(flags.ticketOrdersV2).toBe(false);
    const { result } = renderHook(() => useRefundRequests(['n1'], enabled), { wrapper: wrapper() });
    await new Promise((r) => setTimeout(r, 20));
    expect(result.current.fetchStatus).toBe('idle');
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('the refund request RPCs are named in requestsApi.ts only', () => {
  const root = join(process.cwd(), 'src');
  const files: string[] = [];
  const walk = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) { if (f !== '__tests__') walk(p); } else if (/\.(ts|tsx)$/.test(f)) files.push(p);
    }
  };
  walk(root);
  it.each([READ, DECLINE])('%s', (name) => {
    const hits = files.filter((f) => readFileSync(f, 'utf8').includes(name)).map((f) => relative(root, f).split(sep).join('/'));
    expect(hits).toEqual(['modules/organiser/p3/tickets/requestsApi.ts']);
  });
});
