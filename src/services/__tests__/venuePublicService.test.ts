import { describe, it, expect, vi } from 'vitest';

const rpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));

const { fetchPublicVenue } = await import('../venuePublicService');

describe('fetchPublicVenue', () => {
  it('rejects on an RPC error (a failed read is not a miss)', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
    await expect(fetchPublicVenue('v1')).rejects.toMatchObject({ message: 'boom' });
  });
  it('returns null for a true miss', async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(fetchPublicVenue('v1')).resolves.toBeNull();
  });
  it('returns the row', async () => {
    rpc.mockResolvedValue({ data: { id: 'v1' }, error: null });
    await expect(fetchPublicVenue('v1')).resolves.toEqual({ id: 'v1' });
  });
});
