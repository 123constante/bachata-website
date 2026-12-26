// Loosely-typed RPC calls through the lazy client.
//
// TEMPORARY BY DESIGN. These RPCs ship from the admin repo and are not in the
// generated Database types yet, so they cannot be called by name without a cast.
// When they land in types.ts this helper should be DELETED and its callers moved
// to the typed `supabase.rpc(...)`, not extended -- it exists to hold one cast
// in one place, not to become the house way of calling RPCs.
//
// It was extracted during the supabase-defer arc (P1): converting the two
// module-scope `supabase.rpc.bind(supabase)` blockers turned a 2-line binding
// into a 9-line async wrapper, duplicated byte-for-byte in two modules.

import { getSupabase } from './getSupabase';

/** load: the client code did not arrive. network: no answer. server: answered with an error. */
export type RpcErrorKind = 'load' | 'network' | 'server';

export type RpcResult = {
  data: unknown;
  error: { message: string; kind?: RpcErrorKind; name?: string } | null;
  status?: number;
};

const NETWORK = /failed to fetch|network|load failed|fetch failed|abort/i;

const messageOf = (e: unknown): string => String((e as { message?: unknown } | null)?.message ?? e);

/** Call an RPC the generated types do not know about yet. Never rejects. */
export async function rpcLoose(
  fn: string,
  args?: Record<string, unknown>,
): Promise<RpcResult> {
  let supabase: Awaited<ReturnType<typeof getSupabase>>;
  try {
    supabase = await getSupabase();
  } catch (e) {
    // Named TypeError so callers that read "no signal" from the name (goingErrorCode) still do.
    return { data: null, error: { message: messageOf(e), name: 'TypeError', kind: 'load' } };
  }
  try {
    const res = await (
      supabase.rpc as unknown as (
        f: string,
        a?: Record<string, unknown>,
      ) => Promise<RpcResult>
    )(fn, args);
    if (res?.error) {
      // supabase-js resolves a failed fetch with status 0.
      const offline = res.status === undefined ? NETWORK.test(res.error.message) : res.status === 0;
      res.error.kind = offline ? 'network' : 'server';
    }
    return res;
  } catch (e) {
    const message = messageOf(e);
    const offline = (e as { name?: string } | null)?.name === 'TypeError' || NETWORK.test(message);
    return { data: null, error: { message, name: (e as { name?: string } | null)?.name, kind: offline ? 'network' : 'server' } };
  }
}
