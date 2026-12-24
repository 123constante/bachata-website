// Prototype only. vite.config.ts hands this file to every import of the real client. Nothing is sent anywhere:
// a command "succeeds", every read stays waiting (main.tsx puts the made-up answers in the query cache).
const never = () => new Promise<never>(() => undefined);
const chain: unknown = new Proxy(() => undefined, {
  get: (_t, k) => (k === 'then' ? (...a: Parameters<Promise<unknown>['then']>) => never().then(...a) : chain),
  apply: () => chain,
});

export const supabase = {
  rpc: (fn: string, args?: unknown) => {
    if (fn !== 'series_command_p5' && fn !== 'occurrence_command_p5') return chain;
    if (JSON.stringify(args ?? '').includes('set_lifecycle')) window.setTimeout(() => window.dispatchEvent(new Event('proto-live')), 50);
    return Promise.resolve({ data: { ok: true, new_version: 8 }, error: null });
  },
  from: () => chain,
  auth: {
    getSession: () => Promise.resolve({ data: { session: null }, error: null }),
    getUser: () => Promise.resolve({ data: { user: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
  },
  functions: { invoke: () => never() },
  storage: { from: () => ({ upload: (path: string) => Promise.resolve({ data: { path }, error: null }), getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
  channel: () => chain,
  removeChannel: () => undefined,
};
export const getSupabase = () => Promise.resolve(supabase);
export default supabase;
