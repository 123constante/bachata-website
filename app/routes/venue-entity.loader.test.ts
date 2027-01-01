import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { QueryClient, hydrate } from '@tanstack/react-query';
import { createQueryClient } from '@/App';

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

const VENUE = { id: ID, slug: 'salle', name: 'Salle', image_url: null, city_name: 'London' };
const ROW = { event_id: 'e1', occurrence_id: 'o1', instance_start: '2027-01-05T19:00:00+00:00', name: 'Night', poster_url: null, type: 'standard' };
const KEY = ['venue-upcoming-events', ID, null, null];

describe('venue loader: events for the server HTML', () => {
  let events: () => Promise<{ data: unknown; error: unknown }>;
  beforeEach(() => {
    rpc.mockReset();
    rpc.mockImplementation((fn: string) =>
      fn === 'calendar_events_dto' ? events() : Promise.resolve({ data: VENUE, error: null }));
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  // What the page's useQuery will find under its own key.
  const held = (res: unknown): unknown => {
    const client: QueryClient = createQueryClient();
    hydrate(client, (res as { data: { dehydratedState: unknown } }).data.dehydratedState);
    return client.getQueryData(KEY);
  };

  it('dehydrates the rows under the page key, in the page shape', async () => {
    events = async () => ({ data: [ROW], error: null });
    expect(held(await run())).toEqual({ all: [ROW], list: [ROW] });
  });

  it('a venue with no events dehydrates an empty list', async () => {
    events = async () => ({ data: null, error: null });
    expect(held(await run())).toEqual({ all: [], list: [] });
  });

  it('a failed events read still renders the page, with nothing held', async () => {
    events = async () => ({ data: null, error: { message: 'boom' } });
    expect(held(await run())).toBeUndefined();
  });

  it('skips the events read when the page will read under a ?from= key', async () => {
    events = async () => ({ data: [ROW], error: null });
    await loader({ params: { id: 'salle' }, request: new Request('https://www.bachatacalendar.co.uk/venue-entity/salle?from=event:e1&occ=o1') } as never);
    expect(rpc.mock.calls.map((c) => c[0])).not.toContain('calendar_events_dto');
  });

  it('a hung events read is dropped after 3 s, page still renders', async () => {
    vi.useFakeTimers();
    events = () => new Promise(() => {});
    const done = run();
    await vi.advanceTimersByTimeAsync(3_000);
    expect(held(await done)).toBeUndefined();
  });
});
