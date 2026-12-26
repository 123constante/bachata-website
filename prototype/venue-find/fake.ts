// Prototype only: made-up data, no network, no Supabase. The test page (Fixture.tsx) swaps in its own rpc answers.
const chain = (): any =>
  new Proxy(function () {}, {
    get: (_t, p) => (p === 'then' ? (r: (v: unknown) => void) => r({ data: null, error: null }) : chain()),
    apply: () => chain(),
  });

const user = { id: 'fx-user', email: 'organiser@example.test' };
const session = { user, access_token: 'x' };
const auth = {
  getSession: async () => ({ data: { session }, error: null }),
  getUser: async () => ({ data: { user }, error: null }),
  onAuthStateChange: (cb: (e: string, s: unknown) => void) => { setTimeout(() => cb('INITIAL_SESSION', session)); return { data: { subscription: { unsubscribe() {} } } }; },
};

export const supabase: any = new Proxy({ rpc: () => new Promise(() => undefined), auth } as Record<string | symbol, unknown>, {
  get: (t, p) => (p === 'then' ? undefined : p in t ? t[p] : chain()),
});
export const getSupabase = async () => supabase;
