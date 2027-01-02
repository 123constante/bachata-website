import { describe, expect, it, vi } from 'vitest';
import { findByOldDancerSlug } from './oldDancerSlug';

const ID = 'c81746db-945b-47af-bdca-501886e105e0';

function client(data: { id: string; slug: string }[]) {
  const q = { select: vi.fn(), gte: vi.fn(), lte: vi.fn(), limit: vi.fn(async () => ({ data, error: null })) };
  q.select.mockReturnValue(q);
  q.gte.mockReturnValue(q);
  q.lte.mockReturnValue(q);
  return { supabase: { from: vi.fn(() => q) } as never, q };
}

describe('findByOldDancerSlug', () => {
  it('finds the person behind an old unclaimed address by the start of the id', async () => {
    const { supabase, q } = client([{ id: ID, slug: 'ana-g' }]);
    await expect(findByOldDancerSlug(supabase, 'unclaimed-c81746db')).resolves.toEqual({ id: ID, slug: 'ana-g' });
    expect(q.gte).toHaveBeenCalledWith('id', 'c81746db-0000-0000-0000-000000000000');
    expect(q.lte).toHaveBeenCalledWith('id', 'c81746db-ffff-ffff-ffff-ffffffffffff');
  });

  it('does not guess between two people', async () => {
    const { supabase } = client([{ id: ID, slug: 'a' }, { id: ID, slug: 'b' }]);
    await expect(findByOldDancerSlug(supabase, 'unclaimed-c81746db')).resolves.toBeNull();
  });

  it('asks nothing for an ordinary address', async () => {
    const { supabase, q } = client([]);
    await expect(findByOldDancerSlug(supabase, 'ana-g')).resolves.toBeNull();
    expect(q.select).not.toHaveBeenCalled();
  });
});
