// MOCKUP ONLY: stands in for the Supabase client. Every read is empty, the invite preview is made up, the claim never answers.
import { INVITE } from './data';

const answer = (data: unknown) => Promise.resolve({ data, error: null, status: 200 });
/** `from(...)` and friends: any chain of calls, ending in an empty list. */
const chain = (): unknown => new Proxy(() => undefined, {
  get: (_t, k) => (k === 'then' ? (ok: (v: unknown) => unknown) => answer([]).then(ok) : chain()),
  apply: () => chain(),
});
export const supabase = {
  rpc: (fn: string) => {
    if (fn === 'redeem_organiser_claim_link_v1') return new Promise<never>(() => undefined);
    return answer(fn === 'organiser_invite_preview_v1' ? INVITE : null);
  },
  from: () => chain(),
  channel: () => chain(),
  removeChannel: () => undefined,
  functions: { invoke: () => answer(null) },
  storage: { from: () => chain() },
  auth: {
    getSession: () => answer({ session: null }),
    getUser: () => answer({ user: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => undefined } } }),
    signInWithOtp: () => answer({}),
    verifyOtp: () => answer({}),
  },
};
export const getSupabase = () => Promise.resolve(supabase);
