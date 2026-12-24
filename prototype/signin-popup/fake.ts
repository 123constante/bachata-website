// Prototype only: made-up data, no network, no Supabase.
import { useMemo, useSyncExternalStore } from 'react';
import { goingStateFor } from '@/modules/going/goingState';
export * from '@/modules/going/goingState';

export const ID = '4ec7a3d5-02bb-4e80-9439-9db4766b00b2';
const NIGHT = '9b1f6a02-3c4d-4e5f-8a70-1b2c3d4e5f60';

let going = false;
const subs = new Set<() => void>();
export const setGoing = (v: boolean) => { going = v; subs.forEach((f) => f()); };
const useGoing = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => going);

const nothing = () => {};
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- prototype only
export const useNightGoing = (args: { viewer: any; night: any }) => {
  const mine = useGoing();
  const view = useMemo(
    () => goingStateFor({ viewer: mine ? { ...args.viewer, kind: 'ready', userId: 'made-up' } : args.viewer, night: args.night, going: mine, count: mine ? 13 : 12, returnTo: null }),
    [args.viewer, args.night, mine],
  );
  return { view, count: mine ? 13 : 12, peopleCount: 12, countKnown: true, people: [], faces: [], peopleLoading: false, peopleError: false, mineError: false, going: mine, tap: nothing, retryMine: nothing, retryPeople: nothing };
};
export const goingKeys = new Proxy({}, { get: () => () => ['made-up'] });
export const invalidateGoing = async () => {};
export const useNightsGoingFaces = () => ({ data: undefined, isLoading: false, isError: false, refetch: nothing });
export const useMyGoing = () => ({ data: undefined, isLoading: false, isError: false, refetch: nothing });

const chain = (): any =>
  new Proxy(function () {}, {
    get: (_t, p) => (p === 'then' ? (r: (v: unknown) => void) => r({ data: null, error: null }) : chain()),
    apply: () => chain(),
  });

const snap = () => ({
  event_id: ID,
  occurrence_id: NIGHT,
  event: {
    name: 'Friday Bachata Social', description: 'A made-up night: class at 8, social till late.', format: 'party', type: 'party',
    lifecycle_status: 'live', is_published: true, actions: {}, photo_urls: [], video_urls: [], music_styles: [], payment_methods: 'door',
  },
  location_default: {}, attendance: { going_count: 12, interested_count: 0, preview: [] },
  organisers: [], occurrences: [],
  occurrence_effective: {
    occurrence_id: NIGHT, lineup: { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] },
    is_live: false, is_upcoming: true, is_past: false, is_cancelled: false,
    starts_at: '2027-01-08T20:00:00', ends_at: '2027-01-09T01:00:00',
  },
});

const rpc = async (name: string) => {
  if (name === 'resolve_public_event_ref_v1') return { data: { id: ID, slug: 'friday-social' }, error: null };
  if (name === 'event_view_p5') return { data: snap(), error: null };
  return { data: null, error: null };
};

const auth = {
  getSession: async () => ({ data: { session: null }, error: null }),
  getUser: async () => ({ data: { user: null }, error: null }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
};

export const supabase: any = new Proxy({ rpc, auth } as Record<string | symbol, unknown>, {
  get: (t, p) => (p === 'then' ? undefined : p in t ? t[p] : chain()),
});
export const getSupabase = async () => supabase;
