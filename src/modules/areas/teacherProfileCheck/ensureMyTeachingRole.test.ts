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
    h.rpc.mockResolvedValue(res);
    expect(await ensureMyTeachingRole()).toBe('error');
  });
  it('a throw maps to error', async () => {
    h.impl = () => { throw new Error('net'); };
    expect(await ensureMyTeachingRole()).toBe('error');
  });
});
