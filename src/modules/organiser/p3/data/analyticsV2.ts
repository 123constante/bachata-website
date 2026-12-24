import { supabase } from '@/integrations/supabase/client';

/**
 * organiser_share_code_v1 answers { share_code, disabled } for an owner or manager. It goes
 * through one narrow caller and the answer is parsed, never cast through.
 * (analytics-v2-removed: the per-series analytics read had no caller.)
 */

type RpcError = { message: string; code?: string } | null;
type Rpc = (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: RpcError }>;
const rpc: Rpc = (fn, args) => (supabase.rpc as unknown as Rpc)(fn, args);

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** A refusal or bad request from the server has a code; a dropped connection has none. */
const isNetwork = (e: unknown): boolean => !(e && typeof e === 'object' && typeof (e as { code?: unknown }).code === 'string' && (e as { code: string }).code !== '');

/** One retry, and only for a network failure. */
async function withOneRetry<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (e) {
    if (!isNetwork(e)) throw e;
    return run();
  }
}

export interface ShareCode {
  /** The code to put after ?ref=, or null when there is no usable one. */
  code: string | null;
  disabled: boolean;
}

export function parseShareCode(v: unknown): ShareCode {
  const o = obj(v);
  const code = typeof o.share_code === 'string' && o.share_code.trim() ? o.share_code.trim() : null;
  return { code, disabled: o.disabled === true };
}

export async function fetchShareCode(pageId: string): Promise<ShareCode> {
  return withOneRetry(async () => {
    const { data, error } = await rpc('organiser_share_code_v1', { p_organiser_id: pageId });
    if (error) throw error;
    return parseShareCode(data);
  });
}

export const shareCodeKey = (userId: string | undefined, pageId: string | undefined) => ['p3-share-code', userId, pageId] as const;

/**
 * The share link: the PUBLIC event URL plus ?ref=<code>. publicEventRef is P3Row.publicEventRef
 * (slug, or legacy_event_id ?? id), never the series id. The code comes only from the RPC.
 */
export function shareLinkOf(origin: string, publicEventRef: string, code: string): string {
  return `${origin}/event/${encodeURIComponent(publicEventRef)}?ref=${encodeURIComponent(code)}`;
}
