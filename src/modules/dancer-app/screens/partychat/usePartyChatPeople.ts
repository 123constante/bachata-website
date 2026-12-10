import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { supabase } from '@/integrations/supabase/client';

export type PartyRole = 'organiser' | 'dj' | 'instructor';
export type ChatMember = { profile_id: string; first_name: string | null; avatar_url: string | null; top_role: PartyRole | null; joined_at: string; is_me: boolean };

const str = (v: unknown) => (typeof v === 'string' ? v : null);
const NOBODY = new Set<string>();
const ROLES: PartyRole[] = ['organiser', 'dj', 'instructor'];

export const parseMembers = (data: unknown): ChatMember[] => {
  // RPC shape: {ok, members:[{profile_id, first_name, avatar_url, role, joined_at, is_me}]}; a bare array is also accepted.
  const list = Array.isArray(data) ? data : (data as { members?: unknown } | null)?.members;
  if (!Array.isArray(list)) return [];
  const out: ChatMember[] = [];
  for (const r of list) {
    const d = (r ?? {}) as Record<string, unknown>;
    if (typeof d.profile_id !== 'string' || typeof d.joined_at !== 'string') continue;
    const role = ROLES.find((x) => x === (d.role ?? d.top_role)) ?? null;
    out.push({ profile_id: d.profile_id, first_name: str(d.first_name), avatar_url: str(d.avatar_url), top_role: role, joined_at: d.joined_at, is_me: d.is_me === true });
  }
  return out;
};

/** member_count / truncated from get_party_chat_members_v1 (PR A); both optional, absent on the older function. */
export const parseMembersMeta = (data: unknown, shown: number): { total: number; truncated: boolean } => {
  const d = (Array.isArray(data) ? {} : (data ?? {})) as Record<string, unknown>;
  const total = typeof d.member_count === 'number' && Number.isFinite(d.member_count) ? Math.max(shown, Math.floor(d.member_count)) : shown;
  return { total, truncated: typeof d.truncated === 'boolean' ? d.truncated : total > shown };
};

/** Members of the chat (RPC, member-only; any failure = no members, never a crash) plus who is online (Realtime presence). */
export const usePartyChatPeople = (chatId: string, enabled: boolean, knownSelfId: string | null, presenceOn: boolean = enabled) => {
  const [members, setMembers] = useState<ChatMember[]>([]);
  const [meta, setMeta] = useState({ total: 0, truncated: false });
  const selfId = knownSelfId ?? members.find((m) => m.is_me)?.profile_id ?? null;
  const [online, setOnline] = useState<Set<string>>(new Set());
  const live = useRef(true);

  const refresh = useCallback(async () => {
    if (!chatId || !enabled) return;
    try {
      const { data, error } = await rpcLoose('get_party_chat_members_v1', { p_chat_id: chatId });
      if (live.current && !error) {
        const list = parseMembers(data);
        setMembers(list);
        setMeta(parseMembersMeta(data, list.length));
      }
    } catch {
      /* show nothing */
    }
  }, [chatId, enabled]);

  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  // First load as soon as the chat is open; later refetches: the screen calls refresh() when members_version changes or the sheet opens.
  useEffect(() => { void refresh(); }, [refresh]);

  // One presence channel per open chat. selfId resolving later must not re-join: it only calls track() on the live channel.
  const chRef = useRef<{ track: (p: { profile_id: string }) => unknown } | null>(null);
  const subscribed = useRef(false);
  const tracked = useRef<string | null>(null);
  const track = () => { const id = selfRef.current; if (id && subscribed.current && tracked.current !== id) { tracked.current = id; void chRef.current?.track({ profile_id: id }); } };
  const selfRef = useRef(selfId);
  useLayoutEffect(() => { selfRef.current = selfId; });
  useEffect(() => {
    if (!chatId || !presenceOn) return undefined;
    try {
      const ch = supabase.channel(`party-chat:${chatId}`);
      const sync = () => {
        try {
          const state = ch.presenceState() as Record<string, { profile_id?: string }[]>;
          const ids = new Set<string>();
          for (const [key, metas] of Object.entries(state)) {
            for (const m of metas) if (typeof m.profile_id === 'string') ids.add(m.profile_id);
            if (metas.length === 0) ids.add(key);
          }
          if (live.current) setOnline(ids);
        } catch {
          /* everyone stays Others */
        }
      };
      chRef.current = ch;
      ch.on('presence', { event: 'sync' }, sync).subscribe((status: string) => {
        if (status === 'SUBSCRIBED') { subscribed.current = true; track(); }
      });
      return () => { subscribed.current = false; tracked.current = null; chRef.current = null; void supabase.removeChannel(ch); };
    } catch {
      return undefined;
    }
  }, [chatId, presenceOn]);
  useEffect(track, [selfId]);

  return { members, online: presenceOn ? online : NOBODY, refresh, selfId, total: Math.max(meta.total, members.length), truncated: meta.truncated };
};
