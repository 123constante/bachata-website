import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * The hidden test dancers (B100). The rule lives in the admin RPC
 * dancer_directory_hidden_ids_v1(), which returns uuid[] (never NULL; {} when
 * none) and anon may execute. Call it ONCE per read, never per id:
 *   - app/lib/peopleListRows.ts  server-rendered /dancers links
 *   - src/pages/Dancers.tsx      /dancers list
 *   - app/routes/sitemap.tsx     /dancers/:id URLs
 *   - app/routes/dancers.tsx     the profile page's noindex
 *
 * An RPC error THROWS: a list must never fail open and show a hidden profile.
 */

const HIDDEN_IDS_RPC = 'dancer_directory_hidden_ids_v1';

// The RPC is not in the generated types; this is the only place it is cast.
type HiddenIdsRpc = {
  rpc: (fn: typeof HIDDEN_IDS_RPC) => PromiseLike<{ data: unknown; error: unknown }>;
};

export async function fetchDancerDirectoryHiddenIds(
  client: Pick<SupabaseClient, 'rpc'>,
): Promise<string[]> {
  const { data, error } = await (client as unknown as HiddenIdsRpc).rpc(HIDDEN_IDS_RPC);
  if (error) throw error;
  if (data == null) return [];
  if (!Array.isArray(data)) throw new Error(`${HIDDEN_IDS_RPC} returned a non-array payload`);
  return data as string[];
}

export function withoutHiddenDancers<T extends { id: string }>(rows: T[], hiddenIds: readonly string[]): T[] {
  if (hiddenIds.length === 0) return rows;
  const hidden = new Set(hiddenIds);
  return rows.filter((row) => !hidden.has(row.id));
}
