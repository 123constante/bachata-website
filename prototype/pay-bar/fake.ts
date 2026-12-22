// Prototype only: made-up data, no network, no Supabase.
export const ID = '4ec7a3d5-02bb-4e80-9439-9db4766b00b2';
export const state = { pay: 'door' as string | null, ticket: null as string | null, past: false };

const chain = (): any =>
  new Proxy(function () {}, {
    get: (_t, p) => (p === 'then' ? (r: (v: unknown) => void) => r({ data: null, error: null }) : chain()),
    apply: () => chain(),
  });

const snap = () => ({
  event_id: ID,
  occurrence_id: null,
  event: {
    name: 'Friday Bachata Social', description: 'A made-up night: class at 8, social till late.', format: 'party', type: 'party',
    lifecycle_status: 'live', is_published: true, actions: state.ticket ? { ticket_url: state.ticket } : {},
    photo_urls: [], video_urls: [], music_styles: [], payment_methods: state.pay,
  },
  location_default: {}, attendance: { going_count: 2, interested_count: 0, preview: [] },
  organisers: [], occurrences: [],
  occurrence_effective: {
    occurrence_id: 'occ-1', lineup: { teachers: [], djs: [], dancers: [], vendors: [], videographers: [] },
    is_live: false, is_upcoming: !state.past, is_past: state.past, is_cancelled: false,
    starts_at: state.past ? '2026-12-04T20:00:00' : '2027-01-08T20:00:00',
    ends_at: state.past ? '2026-12-05T01:00:00' : '2027-01-09T01:00:00',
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
