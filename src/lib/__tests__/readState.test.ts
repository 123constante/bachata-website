import { describe, expect, it, vi } from 'vitest';
import { readStateOf } from '../readState';

type Q = Parameters<typeof readStateOf<string[] | null>>[0];
const q = (o: Partial<Q>): Q => ({ data: undefined, isError: false, isPending: false, fetchStatus: 'idle', refetch: vi.fn(), ...o }) as Q;

describe('readStateOf', () => {
  it.each<[string, Partial<Q>, object]>([
    ['success', { data: ['a'] }, { kind: 'ready', data: ['a'], stale: false }],
    ['success with [] is a confirmed none', { data: [] }, { kind: 'ready', data: [], stale: false }],
    ['success with null is a confirmed none', { data: null }, { kind: 'ready', data: null, stale: false }],
    ['refreshing', { data: ['a'], fetchStatus: 'fetching' }, { kind: 'ready', data: ['a'], stale: false }],
    ['data + failed refresh', { data: ['a'], isError: true }, { kind: 'ready', data: ['a'], stale: true }],
    ['data + paused refresh', { data: ['a'], fetchStatus: 'paused' }, { kind: 'ready', data: ['a'], stale: true }],
    ['error', { isError: true }, { kind: 'failed', offline: false }],
    ['error, retry paused', { isError: true, fetchStatus: 'paused' }, { kind: 'failed', offline: true }],
    ['paused first read', { isPending: true, fetchStatus: 'paused' }, { kind: 'failed', offline: true }],
    ['disabled', { isPending: true }, { kind: 'idle' }],
    ['loading', { isPending: true, fetchStatus: 'fetching' }, { kind: 'loading' }],
  ])('%s', (_n, input, want) => {
    const got = readStateOf(q(input));
    expect(got).toMatchObject(want);
    expect(got.kind).toBe((want as { kind: string }).kind);
  });

  it('retry asks again, from failed and from ready', () => {
    for (const o of [{ isError: true }, { data: [], isError: true }] as Partial<Q>[]) {
      const refetch = vi.fn();
      const s = readStateOf(q({ ...o, refetch }));
      if (s.kind !== 'failed' && s.kind !== 'ready') throw new Error(s.kind);
      s.retry();
      expect(refetch).toHaveBeenCalledTimes(1);
    }
  });
});
