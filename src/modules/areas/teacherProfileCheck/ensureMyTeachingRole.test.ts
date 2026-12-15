import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ rpc: vi.fn(), impl: null as null | (() => unknown) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => (h.impl ? h.impl() : h.rpc(...a)) } }));
import { ensureMyTeachingRole } from './ensureMyTeachingRole';

beforeEach(() => { h.rpc.mockReset(); h.impl = null; });

describe('ensureMyTeachingRole', () => {
  it.each(['created', 'exists', 'not_teacher', 'possible_duplicate', 'incomplete'])('passes %s through', async (status) => {
    h.rpc.mockResolvedValue({ data: { status }, error: null });
    expect(await ensureMyTeachingRole()).toBe(status);
    expect(h.rpc).toHaveBeenCalledWith('ensure_my_teaching_role_v1');
  });
  it.each([
    ['rpc error', { data: null, error: { message: 'x' } }],
    ['unknown status', { data: { status: 'weird' }, error: null }],
    ['null data', { data: null, error: null }],
  ])('%s maps to error', async (_n, res) => {
    vi.useFakeTimers();
    h.rpc.mockResolvedValue(res);
    const p = ensureMyTeachingRole();
    await vi.advanceTimersByTimeAsync(1500);
    expect(await p).toBe('error');
    vi.useRealTimers();
  });
  it('a throw maps to error', async () => {
    vi.useFakeTimers();
    h.impl = () => { throw new Error('net'); };
    const p = ensureMyTeachingRole();
    await vi.advanceTimersByTimeAsync(1500);
    expect(await p).toBe('error');
    vi.useRealTimers();
  });
  it('first error then created: returns created after 2 calls', async () => {
    vi.useFakeTimers();
    h.rpc.mockResolvedValueOnce({ data: null, error: { message: 'net' } }).mockResolvedValueOnce({ data: { status: 'created' }, error: null });
    const p = ensureMyTeachingRole();
    await vi.advanceTimersByTimeAsync(1500);
    expect(await p).toBe('created');
    expect(h.rpc).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
  it('error twice: error, still only 2 calls', async () => {
    vi.useFakeTimers();
    h.rpc.mockResolvedValue({ data: null, error: { message: 'net' } });
    const p = ensureMyTeachingRole();
    await vi.advanceTimersByTimeAsync(5000);
    expect(await p).toBe('error');
    expect(h.rpc).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
  it('a good first answer is not retried', async () => {
    h.rpc.mockResolvedValue({ data: { status: 'exists' }, error: null });
    expect(await ensureMyTeachingRole()).toBe('exists');
    expect(h.rpc).toHaveBeenCalledTimes(1);
  });
  it('a thrown rpc after a good call path never rejects (mount path ignores the result)', async () => {
    h.rpc.mockResolvedValue({ data: { status: 'created' }, error: null });
    await expect(ensureMyTeachingRole()).resolves.toBe('created');
    expect(h.rpc).toHaveBeenCalledWith('ensure_my_teaching_role_v1');
  });
});
