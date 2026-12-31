// Mockup only: stands in for the chat and week reads, so the real screens draw with made-up data.
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { CITY_LONDON } from '@/modules/dancer-app/api/fixtures';
import { addDaysToKey } from '@/lib/londonDate';
import type { PartyWeek } from '@/modules/dancer-app/screens/nights/partyWeekApi';
import type { ChatInfo, Fetched, SyncUpdate } from '@/modules/dancer-app/screens/partychat/partyChatSync';
import { CHAT_ID, CITY, NEED, TODAY, YESTERDAY } from './data';
import { getScene, join, sendMessage, useScene } from './store';

export const UNREAD_KEY = ['party-unread'] as const;
export const fetchPartyUnread = async () => ({ muted: false, unread: 0 });
export const fetchPartyUnreadBatched = fetchPartyUnread;
export const setPartyMuted = async () => true;
export const fetchActiveCities = async () => [{ id: CITY_LONDON.id, name: CITY }];

export const fetchPartyWeek = async (): Promise<PartyWeek> => {
  const s = getScene();
  const state = s.mine === 'none' ? 'none' : s.mine === 'in' ? 'in' : s.mine;
  return {
    hidden: false, today: TODAY,
    days: Array.from({ length: 7 }, (_, i) => (i === 0
      ? { date: TODAY, state, cityId: CITY_LONDON.id, cityName: CITY, chatId: s.mine === 'none' ? null : CHAT_ID, closesAt: null, joined: s.joined, chatExists: s.joined >= NEED }
      : { date: addDaysToKey(TODAY, i), state: 'none' as const, cityId: null, cityName: null, chatId: null, closesAt: null, joined: null, chatExists: false })),
  };
};
export const joinPartyDate = async () => { join(); return { ok: true, error: null }; };

const chatInfo = (): ChatInfo => {
  const closed = getScene().mine === 'closed';
  return { id: CHAT_ID, city_name: CITY, party_date: closed ? YESTERDAY : TODAY, closes_at: null, state: closed ? 'closed' : 'open' };
};
export const fetchChat = async (): Promise<Fetched> => ({ kind: 'ok', page: { chat: chatInfo(), messages: [], has_more: false } } as unknown as Fetched);

export const rpcLoose = async (fn: string, args: Record<string, unknown>) => {
  if (fn === 'post_party_chat_message_v1' && typeof args.p_body === 'string') sendMessage(args.p_body);
  return { data: { ok: true }, error: null };
};

type Handlers = { onUpdate: (u: SyncUpdate) => void };
export const usePartyChatSync = (_chatId: string, handlers: Handlers): { pollNow: () => void } => {
  const ref = useRef(handlers);
  ref.current = handlers;
  const emit = useCallback(() => {
    ref.current.onUpdate({ chat: chatInfo(), messages: getScene().msgs, removedIds: [], hasOlder: false, legacy: false, membersVersion: '1' });
  }, []);
  useEffect(() => { emit(); }, [emit]);
  return useMemo(() => ({ pollNow: emit }), [emit]);
};

const refresh = async () => {};
export const usePartyChatPeople = (_chatId: string, enabled: boolean) => {
  const s = useScene();
  return useMemo(() => ({ members: enabled ? s.members : [], online: s.mine === 'closed' ? new Set<string>() : s.online, refresh, selfId: 'me', total: s.total, truncated: false }), [enabled, s.members, s.online, s.total, s.mine]);
};
