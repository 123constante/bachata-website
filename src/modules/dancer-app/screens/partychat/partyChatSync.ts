import { useEffect, useLayoutEffect, useRef } from 'react';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { reportClientErrorLazy } from '@/lib/reportClientErrorLazy';

export type ChatMsg = { id: string; profile_id: string | null; display_name: string | null; avatar_url: string | null; body: string; created_at: string; mine: boolean };
export type ChatInfo = { id: string; city_name: string | null; party_date: string | null; closes_at: string | null; state: 'open' | 'closed' };
export type Page = { chat: ChatInfo; messages: ChatMsg[]; has_more: boolean };
export type Fetched = { kind: 'ok'; page: Page } | { kind: 'not_member' } | { kind: 'error'; detail: string };

/** One poll answer, from get_party_chat_sync_v1 or (fallback) the older get_party_chat_v1. */
export type SyncUpdate = {
  chat: ChatInfo;
  messages: ChatMsg[];
  /** Admin-removed ids to drop (sync only; the fallback path uses dropRemoved on the page range). */
  removedIds: string[];
  hasOlder: boolean;
  /** True on the fallback path: no members_version, so the caller refetches members on its own schedule. */
  legacy: boolean;
  membersVersion: string | null;
};

const str = (v: unknown) => (typeof v === 'string' ? v : null);
export const parseMsg = (m: unknown): ChatMsg | null => {
  const d = (m ?? {}) as Record<string, unknown>;
  if (typeof d.id !== 'string' || typeof d.body !== 'string' || typeof d.created_at !== 'string') return null;
  return { id: d.id, profile_id: str(d.profile_id), display_name: str(d.display_name), avatar_url: str(d.avatar_url), body: d.body, created_at: d.created_at, mine: d.mine === true };
};
const parseChat = (c: unknown): ChatInfo | null => {
  const d = (c ?? {}) as Record<string, unknown>;
  if (typeof d.id !== 'string') return null;
  return { id: d.id, city_name: str(d.city_name), party_date: str(d.party_date), closes_at: str(d.closes_at), state: d.state === 'closed' ? 'closed' : 'open' };
};
const parseMsgs = (v: unknown) => (Array.isArray(v) ? v : []).map(parseMsg).filter((m): m is ChatMsg => !!m);

/** The older call: newest page, or one page before `before`. Kept for "Show earlier" and as the fallback poll. */
export const fetchChat = async (chatId: string, before: string | null = null): Promise<Fetched> => {
  try {
    const { data, error } = await rpcLoose('get_party_chat_v1', { p_chat_id: chatId, p_before: before, p_limit: 50 });
    if (error) return { kind: 'error', detail: 'rpc_error' };
    const d = (data ?? {}) as Record<string, unknown>;
    if (d.ok !== true) return d.error === 'not_member' ? { kind: 'not_member' } : { kind: 'error', detail: str(d.error) ?? 'not_ok' };
    const chat = parseChat(d.chat);
    if (!chat) return { kind: 'error', detail: 'bad_shape' };
    return { kind: 'ok', page: { chat, messages: parseMsgs(d.messages), has_more: d.has_more === true } };
  } catch {
    return { kind: 'error', detail: 'threw' };
  }
};

export type SyncResult =
  | { kind: 'ok'; update: SyncUpdate; cursor: string; moreSince: boolean; nextPollMs: number }
  | { kind: 'not_member' }
  | { kind: 'paused' }
  | { kind: 'missing' }
  | { kind: 'error'; detail: string };

// PostgREST says PGRST202 / Postgres 42883 when the function is not deployed (PR A migrations not applied yet).
const isMissingFn = (e: { message?: string; code?: string }) =>
  e.code === 'PGRST202' || e.code === '42883' || /could not find the function|function .* does not exist/i.test(e.message ?? '');

/** get_party_chat_sync_v1: one call per tick. `missing` = the function is not in the database yet. */
export const callSync = async (chatId: string, since: string | null): Promise<SyncResult> => {
  try {
    const { data, error } = await rpcLoose('get_party_chat_sync_v1', { p_chat_id: chatId, p_since: since });
    if (error) return isMissingFn(error as { message?: string; code?: string }) ? { kind: 'missing' } : { kind: 'error', detail: 'rpc_error' };
    const d = (data ?? {}) as Record<string, unknown>;
    if (d.ok !== true) {
      if (d.error === 'not_member') return { kind: 'not_member' };
      if (d.error === 'paused') return { kind: 'paused' };
      return { kind: 'error', detail: str(d.error) ?? 'not_ok' };
    }
    const chat = parseChat(d.chat);
    if (!chat || typeof d.cursor !== 'string') return { kind: 'error', detail: 'bad_shape' };
    const removedIds = (Array.isArray(d.removed_ids) ? d.removed_ids : []).filter((x): x is string => typeof x === 'string');
    const next = typeof d.next_poll_ms === 'number' && Number.isFinite(d.next_poll_ms) ? Math.max(0, d.next_poll_ms) : 10000;
    return {
      kind: 'ok',
      update: { chat, messages: parseMsgs(d.messages), removedIds, hasOlder: d.has_older === true, legacy: false, membersVersion: str(d.members_version) },
      cursor: d.cursor,
      moreSince: d.more_since === true,
      nextPollMs: next,
    };
  } catch {
    return { kind: 'error', detail: 'threw' };
  }
};

const BACKOFF_BASE_MS = 5000;
export const BACKOFF_CAP_MS = 60000;
export const PAUSED_RETRY_MS = 60000;
const LEGACY_POLL_MS = 5000;
const REPORT_EVERY_MS = 60000;

/** Exponential backoff with +-25% jitter, capped near 60s. `failures` is the consecutive count (1 = first). */
export const backoffMs = (failures: number, rand: () => number = Math.random): number => {
  const base = Math.min(BACKOFF_CAP_MS, BACKOFF_BASE_MS * 2 ** Math.max(0, failures - 1));
  return Math.round(base * (0.75 + rand() * 0.5));
};

export type SyncHandlers = {
  onUpdate: (u: SyncUpdate) => void;
  onNotMember: () => void;
  onPaused: (paused: boolean) => void;
  /** A poll failed (before backoff); `n` is the consecutive failure count. */
  onError: (n: number) => void;
};

/**
 * The chat's poll loop. One get_party_chat_sync_v1 per tick with the cursor from the last answer; the
 * server sets the pace (next_poll_ms, 0 = chat closed = stop for good). more_since polls again at once,
 * errors back off, not_member stops, the hidden tab pauses and resumes with one immediate sync, and a
 * database without the function falls back to get_party_chat_v1 every 5s. Returns `pollNow`.
 */
export const usePartyChatSync = (chatId: string, handlers: SyncHandlers): { pollNow: () => void } => {
  const hRef = useRef(handlers);
  useLayoutEffect(() => { hRef.current = handlers; });
  const nowRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!chatId) return undefined;
    let live = true;
    let stopped = false;
    let inflight = false;
    let queued = false;
    let legacy = false;
    let failures = 0;
    let cursor: string | null = null;
    let timer: number | undefined;
    let lastReport = 0;

    const schedule = (ms: number) => {
      if (!live || stopped) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void tick(), ms);
    };
    const fail = (detail: string) => {
      failures += 1;
      hRef.current.onError(failures);
      const t = Date.now();
      // First failure of a run is reported, then at most one per minute; the reporter also de-duplicates and caps per page load.
      if (failures === 1 || t - lastReport >= REPORT_EVERY_MS) {
        lastReport = t;
        reportClientErrorLazy(new Error(`party chat poll failed: ${detail}`), 'error');
      }
      return backoffMs(failures);
    };

    async function tick(): Promise<void> {
      if (!live || stopped || document.hidden) return; // hidden: no reschedule, the visibility handler resumes
      if (inflight) { queued = true; return; }
      inflight = true;
      queued = false;
      let next: number | null = null;
      try {
        if (legacy) {
          const r = await fetchChat(chatId);
          if (!live) return;
          if (r.kind === 'not_member') { stopped = true; hRef.current.onNotMember(); return; }
          if (r.kind === 'error') { next = fail(r.detail); } else {
            failures = 0;
            hRef.current.onUpdate({ chat: r.page.chat, messages: r.page.messages, removedIds: [], hasOlder: r.page.has_more, legacy: true, membersVersion: null });
            if (r.page.chat.state === 'closed') stopped = true; else next = LEGACY_POLL_MS;
          }
        } else {
          const r = await callSync(chatId, cursor);
          if (!live) return;
          if (r.kind === 'missing') { legacy = true; next = 0; }
          else if (r.kind === 'not_member') { stopped = true; hRef.current.onNotMember(); return; }
          else if (r.kind === 'paused') { failures = 0; hRef.current.onPaused(true); next = Math.round(PAUSED_RETRY_MS * (0.85 + Math.random() * 0.3)); }
          else if (r.kind === 'error') { next = fail(r.detail); }
          else {
            failures = 0;
            cursor = r.cursor;
            hRef.current.onPaused(false);
            hRef.current.onUpdate(r.update);
            if (r.moreSince) next = 0;
            else if (r.nextPollMs === 0) stopped = true;
            else next = r.nextPollMs;
          }
        }
      } catch (e) {
        next = fail(e instanceof Error ? e.message : 'threw');
      } finally {
        inflight = false;
      }
      if (queued && !stopped) next = 0;
      if (next !== null) schedule(next);
    }

    nowRef.current = () => { if (live && !stopped) { window.clearTimeout(timer); void tick(); } };
    const vis = () => { if (!document.hidden && live && !stopped) { window.clearTimeout(timer); void tick(); } };
    document.addEventListener('visibilitychange', vis);
    void tick();
    return () => { live = false; window.clearTimeout(timer); document.removeEventListener('visibilitychange', vis); nowRef.current = () => {}; };
  }, [chatId]);

  return { pollNow: () => nowRef.current() };
};
