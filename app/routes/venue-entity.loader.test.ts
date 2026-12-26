import { describe, it, expect, vi, beforeEach } from 'vitest';

// A failed venue read must reach the client as a retryable 500, never a 404+noindex.
const rpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
vi.mock('@/pages/VenueEntity', () => ({ default: () => null }));
vi.mock('../detailLoader', async (orig) => ({
  ...(await orig<typeof import('../detailLoader')>()),
  resolveEntityInLoader: vi.fn(async () => ({ id: ID, slug: 'salle', arrivedViaUuid: false })),
}));

const ID = '11111111-2222-4333-8444-555555555555';
const { loader } = await import('./venue-entity');

const run = () =>
  loader({ params: { id: 'salle' }, request: new Request('https://www.bachatacalendar.co.uk/venue-entity/salle') } as never) as Promise<unknown>;
const thrown = () => run().then(() => { throw new Error('resolved'); }, (e: unknown) => e);
// react-router's throwDetailNotFound throws data()/Response carrying status 404.
const statusOf = (e: unknown) => {
  const x = e as { status?: number; init?: { status?: number } };
  return x.status ?? x.init?.status;
};

describe('venue loader', () => {
  beforeEach(() => rpc.mockReset());

  it('an RPC error propagates as something that is not a 404', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
    const e = await thrown();
    expect(statusOf(e)).not.toBe(404);
    expect(e).toMatchObject({ message: 'boom' });
  });

  it('a true miss is still a 404', async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    expect(statusOf(await thrown())).toBe(404);
  });
});
