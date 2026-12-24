import { batchLoader } from '@/lib/batchRpc';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { getSupabase } from '@/integrations/supabase/getSupabase';

export type PartyCard =
  | { state: 'none' | 'closed'; city_id: string | null; chat_id: string | null; closes_at: string | null }
  | { state: 'in' | 'open'; city_id: string | null; chat_id: string | null; closes_at: string | null };

const STATES = ['none', 'in', 'open', 'closed'];

const parsePartyCard = (data: unknown): PartyCard | null => {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (typeof d.state !== 'string' || !STATES.includes(d.state)) return null;
  const s = (v: unknown) => (typeof v === 'string' ? v : null);
  return { state: d.state as PartyCard['state'], city_id: s(d.city_id), chat_id: s(d.chat_id), closes_at: s(d.closes_at) };
};

/** get_party_card_v1; null on any failure (the card stays silent). */
export const fetchPartyCard = async (): Promise<PartyCard | null> => {
  const { data, error } = await rpcLoose('get_party_card_v1');
  if (error) return null;
  return parsePartyCard(data);
};

/** register_party_interest_v1: true = joined (or already in); false = failed. */
export const joinParty = async (cityId: string): Promise<{ ok: boolean; error: string | null }> => {
  try {
    const { data, error } = await rpcLoose('register_party_interest_v1', { p_city_id: cityId, p_party_date: null });
    if (error) return { ok: false, error: 'call_failed' };
    const d = (data ?? {}) as { ok?: unknown; error?: unknown };
    if (d.ok === true) return { ok: true, error: null };
    return { ok: false, error: typeof d.error === 'string' ? d.error : 'call_failed' };
  } catch {
    return { ok: false, error: 'call_failed' };
  }
};

export const UNREAD_KEY = ['party-unread'] as const;
export type PartyUnread = { muted: boolean; unread: number };

const parsePartyUnread = (data: unknown): PartyUnread | null => {
  const d = (data ?? {}) as Record<string, unknown>;
  if (d.ok !== true || typeof d.muted !== 'boolean') return null;
  const n = typeof d.unread === 'number' && Number.isFinite(d.unread) ? Math.max(0, Math.min(99, Math.floor(d.unread))) : 0;
  return { muted: d.muted, unread: d.muted ? 0 : n };
};

/** get_party_chat_unread_v1; null on any failure or not_member (no badge, no Muted line). */
export const fetchPartyUnread = async (chatId: string): Promise<PartyUnread | null> => {
  try {
    const { data, error } = await rpcLoose('get_party_chat_unread_v1', { p_chat_id: chatId });
    return error ? null : parsePartyUnread(data);
  } catch {
    return null;
  }
};

const loadUnread = batchLoader<string>(200, (ids) => rpcLoose('get_party_chat_unread_batch_v1', { p_chat_ids: ids }));

/** fetchPartyUnread for a list of chats: asked together, one call. */
export const fetchPartyUnreadBatched = async (chatId: string): Promise<PartyUnread | null> => {
  try {
    return parsePartyUnread(await loadUnread(chatId));
  } catch {
    return null;
  }
};

/** set_party_chat_muted_v1: true = saved. */
export const setPartyMuted = async (chatId: string, muted: boolean): Promise<boolean> => {
  try {
    const { data, error } = await rpcLoose('set_party_chat_muted_v1', { p_chat_id: chatId, p_muted: muted });
    return !error && ((data ?? {}) as { ok?: unknown }).ok === true;
  } catch {
    return false;
  }
};

export type CityOption = { id: string; name: string };

export const fetchActiveCities = async (): Promise<CityOption[]> => {
  const supabase = await getSupabase();
  const { data, error } = await supabase.from('cities').select('id, name').eq('is_active', true).order('name');
  if (error || !data) return [];
  return (data as { id: string; name: string }[]).filter((c) => c.id && c.name);
};
