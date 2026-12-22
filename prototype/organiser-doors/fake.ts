// Prototype only: made-up data, no network, no Supabase.
export const state = { sendFails: false, codeWrong: false, asked: false };

const ok = (data: unknown) => Promise.resolve({ data, error: null });
const fail = (message: string) => Promise.resolve({ data: null, error: { message } });

const VENUES = [
  { id: 'v1', name: 'The Example Room', neighbourhood: 'Digbeth', city_name: 'Birmingham', address: '1 Example Street', postcode: 'B5 6XX' },
  { id: 'v2', name: 'Sample Hall', neighbourhood: 'Digbeth', city_name: 'Birmingham', address: '2 Sample Road', postcode: 'B5 5XX' },
];

const rpc = (name: string) => {
  if (name === 'get_organiser_venue_options_v1') return ok(VENUES);
  if (name === 'organiser_create_venue_v1') return ok({ ok: true, id: 'v3', name: 'New Sample Room', city_name: 'Birmingham' });
  if (name === 'claim_organiser_v1') return ok({ already_claimed: false });
  if (name === 'request_organiser_access_v1') return state.asked ? fail('request_pending') : ok({ request_id: 'r1', status: 'pending' });
  if (name === 'admin_needs_you_v1') {
    return ok({ items: state.asked ? [] : [{ id: 'n1', reason: 'email_mismatch_claim', organiser_id: 'o1', label: 'Latin Nights, Birmingham', detail: '\u201cI run the Tuesday classes\u201d \u00b7 sam@example.com' }] });
  }
  if (name === 'admin_resolve_claim_v1') { state.asked = true; return ok({ success: true }); }
  return ok(null);
};

const place = { name: 'New Sample Room', street: '1 Example Street', city: 'Birmingham', postcode: 'B5 6XX', lat: 52.475, lng: -1.885 };
const functions = {
  invoke: async (_fn: string, opts?: { body?: { mode?: string } }) => {
    const mode = opts?.body?.mode;
    if (mode === 'search') return { data: { ok: true, results: [place] }, error: null };
    if (mode === 'details') return { data: { ok: true, station: { name: 'Sample Street', walkMinutes: 6 }, parking: 'Car park 2 min walk' }, error: null };
    return { data: { ok: true, place }, error: null };
  },
};

const user = { id: 'u1', email: 'you@example.com' };
const auth = {
  signInWithOtp: async () => (state.sendFails ? { error: { message: 'smtp' } } : { error: null }),
  verifyOtp: async () => (state.codeWrong ? { error: { message: 'otp_expired' } } : { error: null }),
  getSession: async () => ({ data: { session: null }, error: null }),
  getUser: async () => ({ data: { user }, error: null }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
};

export const supabase: any = { rpc, functions, auth };
export const getSupabase = async () => supabase;
