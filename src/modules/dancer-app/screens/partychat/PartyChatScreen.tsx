import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, MoreVertical } from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { rpcLoose } from '@/integrations/supabase/rpcLoose';
import { SheetView, useKeyboardInset } from '@/modules/organiser/ui';
import { PersonAvatar } from '@/components/account/profiles/PersonAvatar';
import { PARTY_CHAT_ENABLED } from '../nights/partyChatFlag';
import { UNREAD_KEY, fetchPartyUnread, setPartyMuted } from '../nights/partyChatApi';
import { PartyChatPeopleSheet, PartyChatStrip } from './PartyChatPeople';
import { usePartyChatPeople, type ChatMember } from './usePartyChatPeople';
import { MeetInChat, type MeetPost } from '../meetup/meetHosts';
import { fetchChat, usePartyChatSync, type ChatInfo, type ChatMsg, type Fetched, type SyncUpdate } from './partyChatSync';

const NIGHTS = '/app/nights';
const MAX = 500;
const READ_EVERY_MS = 15000;
const ACCENT = 'bg-[var(--da-violet,#7c5cff)] text-[#14101f]';
const BTN = 'min-h-[44px] rounded-[12px] px-[14px] text-[15px] font-bold';

export type { ChatMsg };

/** One command RPC: the error string the server sent, or null for ok. */
const command = async (fn: string, args: Record<string, unknown>): Promise<string | null> => {
  try {
    const { data, error } = await rpcLoose(fn, args);
    if (error) return 'call_failed';
    const d = (data ?? {}) as { ok?: unknown; error?: unknown };
    return d.ok === true ? null : typeof d.error === 'string' ? d.error : 'call_failed';
  } catch {
    return 'call_failed';
  }
};

/** Merge by id (poll and older pages overlap), oldest first. */
export const mergeMessages = (a: ChatMsg[], b: ChatMsg[]): ChatMsg[] => {
  const map = new Map<string, ChatMsg>();
  for (const m of [...a, ...b]) map.set(m.id, m);
  return [...map.values()].sort((x, y) => (x.created_at < y.created_at ? -1 : x.created_at > y.created_at ? 1 : 0));
};

const timeFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hour12: false });
const dayFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short' });
const hhmm = (iso: string) => timeFmt.format(new Date(iso));
// Own London-day key (not lib/londonDate: importing more of it grows the shared lib-event-rules chunk, which the event route's budget counts).
const keyFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' });
const dayKey = (d: Date) => keyFmt.format(d);
export const dayLabel = (iso: string, now: Date = new Date()): string => {
  const key = dayKey(new Date(iso));
  const today = dayKey(now);
  if (key === today) return 'Today';
  const yesterday = new Date(new Date(`${today}T12:00:00Z`).getTime() - 86400000).toISOString().slice(0, 10);
  if (key === yesterday) return 'Yesterday';
  return dayFmt.format(new Date(iso)).replace(',', '');
};
const partyDate = (d: string | null) => (d ? dayFmt.format(new Date(`${d.slice(0, 10)}T12:00:00Z`)).replace(',', '') : null);

/**
 * The poll returned the newest page: held messages inside that page's time range but absent from it
 * were removed by an admin, so drop them. Older "Show earlier" messages (before the page) stay.
 */
export const dropRemoved = (cur: ChatMsg[], page: ChatMsg[]): ChatMsg[] => {
  if (page.length === 0) return cur;
  const ids = new Set(page.map((m) => m.id));
  const times = page.map((m) => m.created_at).sort();
  const lo = times[0];
  const hi = times[times.length - 1];
  return cur.filter((m) => ids.has(m.id) || m.created_at < lo || m.created_at > hi);
};

const SEND_ERRORS: Record<string, string> = { too_long: 'Keep it under 500 characters.', slow_down: 'Slow down a little.' };
const PAUSED_LINE = 'Party chat is paused for a little while. It will be back soon.';

const Avatar = ({ m }: { m: ChatMsg }) => <PersonAvatar photoUrl={m.avatar_url} name={m.display_name} size={28} />;

const NO_POSTS: MeetPost[] = [];
/** The meet-up parts (../meetup/meetHosts.tsx). posts: each takes the place of the app message it belongs to. onSynced: after each answer of the poll. */
type MeetProps = { top?: ReactNode; pinned?: ReactNode; posts?: MeetPost[]; draft?: string; onDraft?: (text: string) => void; onSynced?: () => void };

const PartyChatScreen = ({ top = null, pinned = null, posts = NO_POSTS, draft = '', onDraft, onSynced }: MeetProps) => {
  const uid = useAuth().user?.id;
  const { chatId = '' } = useParams();
  const nav = useNavigate();
  const [chat, setChat] = useState<ChatInfo | null>(null);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'not_member' | 'error'>('loading');
  const [paused, setPaused] = useState(false);
  const [text, setText] = useState(draft);
  // Half-typed words go back to the caller on every change, so Back and reopen bring them back.
  useEffect(() => { onDraft?.(text); }, [text, onDraft]);
  const [sendErr, setSendErr] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [menu, setMenu] = useState(false);
  const [reportMode, setReportMode] = useState(false);
  const [reportId, setReportId] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const qc = useQueryClient();
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifErr, setNotifErr] = useState(false);
  const [notifBusy, setNotifBusy] = useState(false);
  const unreadQ = useQuery({ queryKey: [...UNREAD_KEY, chatId, uid ?? null], queryFn: () => fetchPartyUnread(chatId), enabled: notifOpen, retry: false, staleTime: 0 });
  const muted = unreadQ.data?.muted === true;
  const pickMuted = async (next: boolean) => {
    if (notifBusy) return;
    setNotifBusy(true);
    setNotifErr(false);
    const ok = await setPartyMuted(chatId, next);
    setNotifBusy(false);
    if (!ok) { setNotifErr(true); return; }
    await qc.invalidateQueries({ queryKey: UNREAD_KEY });
    setNotifOpen(false);
  };
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const stick = useRef(true);
  const seen = useRef(new Set<string>());
  const kb = useKeyboardInset();
  const [peopleOpen, setPeopleOpen] = useState(false);
  const selfId = msgs.find((m) => m.mine)?.profile_id ?? null;
  const closedNow = chat?.state === 'closed';
  // Presence (the online dot) is removed as soon as the chat closes; the member list stays.
  const people = usePartyChatPeople(chatId, phase === 'ready', selfId, phase === 'ready' && !closedNow);
  const refreshPeople = people.refresh;
  const refreshRef = useRef(refreshPeople);
  refreshRef.current = refreshPeople;

  // Mark read at most once per READ_EVERY_MS; a call inside the window is held and sent when the window ends.
  const lastRead = useRef(0);
  const readTimer = useRef<number | undefined>(undefined);
  const fireRead = useCallback(() => {
    lastRead.current = Date.now();
    void command('mark_party_chat_read_v1', { p_chat_id: chatId }).then((err) => { if (!err) void qc.invalidateQueries({ queryKey: UNREAD_KEY }); });
  }, [chatId, qc]);
  const markRead = useCallback(() => {
    const wait = lastRead.current + READ_EVERY_MS - Date.now();
    if (wait <= 0) { fireRead(); return; }
    if (readTimer.current === undefined) readTimer.current = window.setTimeout(() => { readTimer.current = undefined; fireRead(); }, wait);
  }, [fireRead]);
  useEffect(() => () => window.clearTimeout(readTimer.current), []);

  const forceStick = useRef(false);
  const lastVersion = useRef<string | null | undefined>(undefined);
  const apply = useCallback((u: SyncUpdate, older = false) => {
    setChat(u.chat);
    stick.current = forceStick.current || (!older && atBottom.current);
    forceStick.current = false;
    // Read now, not in a state updater: that can run after the ids below are added.
    if (older || seen.current.size === 0) setHasMore(u.hasOlder);
    const gone = new Set(u.removedIds);
    setMsgs((cur) => {
      const base = older ? cur : u.legacy ? dropRemoved(cur, u.messages) : cur;
      const merged = mergeMessages(base, u.messages);
      return gone.size ? merged.filter((m) => !gone.has(m.id)) : merged;
    });
    setPhase('ready');
    const fresh = u.messages.some((m) => !seen.current.has(m.id));
    u.messages.forEach((m) => seen.current.add(m.id));
    if (fresh && !older && !document.hidden) markRead();
    // Members: only when the server says the set changed (the fallback path has no version, so it keeps refetching).
    if (u.legacy || u.membersVersion !== lastVersion.current) { lastVersion.current = u.membersVersion; void refreshRef.current(); }
  }, [markRead]);

  const sync = usePartyChatSync(chatId, {
    onUpdate: (u) => { apply(u); onSynced?.(); },
    onNotMember: () => setPhase('not_member'),
    onPaused: setPaused,
    onError: () => setPhase((p) => (p === 'loading' ? 'error' : p)),
  });

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [msgs, phase, kb.inset]);
  // The card and the posts grow after their own reads: a reader at the newest message stays there.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && atBottom.current) el.scrollTop = el.scrollHeight;
  }, [top, posts]);

  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 3500); return () => window.clearTimeout(t); }, [toast]);

  const closed = closedNow;
  const send = async () => {
    const sent = text;
    const body = sent.trim();
    if (!body || sending || closed) return;
    setSending(true);
    setSendErr(null);
    const err = await command('post_party_chat_message_v1', { p_chat_id: chatId, p_body: body });
    setSending(false);
    if (!err) {
      // The box stays editable while sending: take off only what went, never what was typed since.
      setText((now) => (now.startsWith(sent) ? now.slice(sent.length).trimStart() : now));
      atBottom.current = true;
      forceStick.current = true;
      sync.pollNow();
      return;
    }
    if (err === 'paused') setPaused(true);
    else if (err === 'closed') setChat((c) => (c ? { ...c, state: 'closed' } : c));
    else if (err === 'not_member') setPhase('not_member');
    else if (err === 'empty') setSendErr(null);
    else setSendErr(SEND_ERRORS[err] ?? 'Couldn\u2019t send. Try again.');
  };

  const report = async () => {
    if (!reportId) return;
    setBusy(true);
    const err = await command('report_party_chat_message_v1', { p_message_id: reportId, p_reason: reason });
    setBusy(false);
    setReportId(null);
    setReason(null);
    setReportMode(false);
    setToast(err && err !== 'own_message' ? 'Couldn\u2019t send the report. Try again.' : 'Thanks, we\u2019ll look at it.');
  };

  const older = async () => {
    if (!msgs[0]) return;
    const r: Fetched = await fetchChat(chatId, msgs[0].created_at);
    if (r.kind === 'ok') apply({ chat: r.page.chat, messages: r.page.messages, removedIds: [], hasOlder: r.page.has_more, legacy: false, membersVersion: lastVersion.current ?? null }, true);
    else if (r.kind === 'not_member') setPhase('not_member');
  };

  const rows = useMemo(() => {
    // Join lines sit among the messages by joined_at; the viewer's own and joins before the first loaded message are skipped.
    const first = msgs[0]?.created_at;
    const joins = first ? people.members.filter((p) => p.joined_at >= first && p.profile_id !== people.selfId && p.first_name) : [];
    const postOn = (id: string) => posts.find((x) => x.messageId === id);
    const items: { at: string; m?: ChatMsg; j?: ChatMember; x?: MeetPost }[] = [...msgs.map((m) => ({ at: m.created_at, m, x: postOn(m.id) })), ...joins.map((j) => ({ at: j.joined_at, j }))];
    items.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.m ? 1 : -1));
    let last = '';
    return items.map((it) => {
      const label = dayLabel(it.at);
      const divider = label !== last ? label : null;
      last = label;
      return { ...it, divider };
    });
  }, [msgs, people.members, people.selfId, posts]);
  // A post whose message is on an earlier page shows above the loaded messages, so it can always be answered.
  const early = hasMore ? posts.filter((x) => !msgs.some((m) => m.id === x.messageId)) : NO_POSTS;

  if (phase === 'not_member') {
    return (
      <main data-testid="party-chat-not-member" className="grid min-h-[100dvh] place-content-center gap-[14px] bg-[var(--da-bg)] p-[16px] text-center text-[var(--fg)]">
        <p className="m-0 text-[17px] font-bold">You&rsquo;re not in this chat.</p>
        <button type="button" onClick={() => nav(NIGHTS)} className={`${BTN} ${ACCENT}`}>Back to Nights</button>
      </main>
    );
  }
  if (paused && phase !== 'ready') {
    return (
      <main data-testid="party-chat-paused" className="grid min-h-[100dvh] place-content-center gap-[14px] bg-[var(--da-bg)] p-[16px] text-center text-[var(--fg)]">
        <p className="m-0 text-[15px]">{PAUSED_LINE}</p>
        <button type="button" onClick={() => nav(NIGHTS)} className={`${BTN} ${ACCENT}`}>Back to Nights</button>
      </main>
    );
  }
  if (phase === 'error') {
    return (
      <main data-testid="party-chat-error" className="grid min-h-[100dvh] place-content-center gap-[14px] bg-[var(--da-bg)] p-[16px] text-center text-[var(--fg)]">
        <p className="m-0 text-[15px]">Couldn&rsquo;t load the chat.</p>
        <button type="button" onClick={() => nav(NIGHTS)} className={`${BTN} ${ACCENT}`}>Back to Nights</button>
      </main>
    );
  }

  const date = partyDate(chat?.party_date ?? null);
  const item = 'flex min-h-[44px] w-full items-center px-[14px] text-left text-[15px]';
  return (
    <main data-testid="party-chat" className="fixed inset-x-0 top-0 z-10 flex flex-col overflow-x-hidden bg-[var(--da-bg)] text-[var(--fg)]" style={{ height: kb.height ? `${kb.height}px` : '100dvh' }}>
      <header className="relative flex items-center gap-[4px] border-b border-[var(--line)] px-[4px] py-[6px]">
        <button type="button" aria-label="Back to Nights" data-testid="party-chat-back" onClick={() => nav(NIGHTS)} className="grid h-[44px] w-[44px] place-items-center"><ArrowLeft size={22} /></button>
        <div className="min-w-0 flex-1">
          <h1 className="m-0 truncate text-[16px] font-extrabold">Party chat{chat?.city_name ? ` \u00b7 ${chat.city_name}` : ''}</h1>
          {date && <p data-testid="party-chat-date" className="m-0 text-[13px] text-[var(--mut)]">{date}</p>}
        </div>
        <button type="button" aria-label="Menu" aria-expanded={menu} data-testid="party-chat-menu" onClick={() => setMenu((v) => !v)} className="grid h-[44px] w-[44px] place-items-center"><MoreVertical size={22} /></button>
        {menu && (
          <div role="menu" className="absolute right-[8px] top-[52px] z-20 w-[200px] overflow-hidden rounded-[12px] border border-[var(--line)] bg-[var(--card)] shadow-lg">
            <button type="button" role="menuitem" data-testid="party-chat-notifications" className={item} onClick={() => { setMenu(false); setNotifErr(false); setNotifOpen(true); }}>Notifications</button>
            <button type="button" role="menuitem" data-testid="party-chat-report" className={item} onClick={() => { setMenu(false); setReportMode(true); }}>Report a message</button>
          </div>
        )}
      </header>
      <p data-testid="party-chat-notice" className="m-0 bg-[var(--card)] px-[12px] py-[6px] text-center text-[13px] text-[var(--mut)]">Admin can read this chat to keep it safe.</p>
      {phase === 'ready' && people.members.length > 0 && <PartyChatStrip members={people.members} online={people.online} partyDate={chat?.party_date ?? null} onOpen={() => { setPeopleOpen(true); void refreshRef.current(); }} total={people.total} />}
      {reportMode && (
        <div data-testid="party-chat-report-banner" className="flex items-center justify-between gap-[8px] bg-[var(--da-violet,#7c5cff)] px-[12px] text-[14px] font-bold text-[#14101f]">
          <span>Tap a message to report it</span>
          <button type="button" data-testid="party-chat-report-cancel" onClick={() => setReportMode(false)} className="min-h-[44px] px-[8px] underline">Cancel</button>
        </div>
      )}
      {pinned}
      <div ref={scroller} data-testid="party-chat-list" onScroll={(e) => { const el = e.currentTarget; atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; }} className="flex flex-1 flex-col gap-[6px] overflow-y-auto overflow-x-hidden px-[10px] py-[10px]">
        {top}
        {hasMore && <button type="button" data-testid="party-chat-older" onClick={() => void older()} className="min-h-[44px] self-center px-[12px] text-[14px] font-bold underline">Show earlier messages</button>}
        {early.map((x) => <div key={`post-${x.key}`} data-testid={`meet-post-${x.key}`}>{x.node(null)}</div>)}
        {phase === 'ready' && msgs.length === 0 && <p className="m-auto text-[14px] text-[var(--mut)]">No messages yet. Say hi.</p>}
        {rows.map(({ m, j, x, divider }) => {
          if (x) {
            return (
              <div key={`post-${x.key}`} data-testid={`meet-post-${x.key}`} className="grid gap-[6px]">
                {divider && <div data-testid="party-chat-day" className="self-center justify-self-center rounded-full bg-[var(--card)] px-[10px] py-[2px] text-[12px] text-[var(--mut)]">{divider}</div>}
                {x.node(m?.body ?? null)}
              </div>
            );
          }
          if (!m) {
            return (
              <div key={`join-${j!.profile_id}`} className="grid gap-[6px]">
                {divider && <div data-testid="party-chat-day" className="self-center justify-self-center rounded-full bg-[var(--card)] px-[10px] py-[2px] text-[12px] text-[var(--mut)]">{divider}</div>}
                <p data-testid="party-chat-join" className="m-0 text-center text-[12px] text-[var(--mut)]"><span className="font-bold text-[var(--hot,#ff3d8b)]">{j!.first_name}</span> joined the chat</p>
              </div>
            );
          }
          const reportable = reportMode && !m.mine;
          return (
            <div key={m.id} className="grid gap-[6px]">
              {divider && <div data-testid="party-chat-day" className="self-center justify-self-center rounded-full bg-[var(--card)] px-[10px] py-[2px] text-[12px] text-[var(--mut)]">{divider}</div>}
              <div className={`flex items-end gap-[6px] ${m.mine ? 'justify-end' : 'justify-start'}`}>
                {!m.mine && <Avatar m={m} />}
                <div
                  data-testid="party-chat-msg"
                  data-mine={m.mine}
                  role={reportable ? 'button' : undefined}
                  tabIndex={reportable ? 0 : undefined}
                  onClick={reportable ? () => setReportId(m.id) : undefined}
                  onKeyDown={reportable ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setReportId(m.id); } } : undefined}
                  className={`max-w-[78%] rounded-[14px] px-[10px] py-[6px] ${m.mine ? ACCENT : 'bg-[var(--card)]'} ${reportable ? 'min-h-[44px] outline outline-2 outline-[var(--da-violet,#7c5cff)]' : ''}`}
                >
                  {!m.mine && <p className="m-0 text-[12px] font-bold opacity-80">{m.display_name ?? 'Dancer'}</p>}
                  <p className="m-0 whitespace-pre-wrap break-words text-[15px]">{m.body}</p>
                  <p className="m-0 text-right text-[11px] opacity-70">{hhmm(m.created_at)}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <footer className="border-t border-[var(--line)] p-[8px]">
        {closed ? (
          <p data-testid="party-chat-closed" className="m-0 py-[10px] text-center text-[15px] text-[var(--mut)]">This chat is closed</p>
        ) : paused ? (
          <p data-testid="party-chat-paused-note" role="status" className="m-0 py-[10px] text-center text-[15px] text-[var(--mut)]">{PAUSED_LINE}</p>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="grid gap-[4px]">
            {sendErr && <p data-testid="party-chat-send-error" role="alert" className="m-0 text-[13px] text-[var(--mut)]">{sendErr}</p>}
            <div className="flex items-center gap-[8px]">
              <input data-testid="party-chat-input" value={text} maxLength={MAX} onChange={(e) => { setText(e.target.value); setSendErr(null); }} aria-label="Message" placeholder="Message" className="min-h-[44px] min-w-0 flex-1 rounded-[22px] border border-[var(--line)] bg-transparent px-[14px] text-[16px]" />
              <button type="submit" data-testid="party-chat-send" disabled={!text.trim() || sending} className={`${BTN} ${ACCENT} disabled:opacity-50`}>Send</button>
            </div>
            {text.length >= MAX - 50 && <p data-testid="party-chat-counter" className="m-0 text-right text-[12px] text-[var(--mut)]">{text.length}/{MAX}</p>}
          </form>
        )}
      </footer>
      {toast && <div role="status" data-testid="party-chat-toast" className="fixed inset-x-[16px] bottom-[84px] z-30 rounded-[12px] bg-[var(--card)] px-[14px] py-[12px] text-center text-[14px] font-bold shadow-lg">{toast}</div>}
      {peopleOpen && phase === 'ready' && people.members.length > 0 && (
        <PartyChatPeopleSheet members={people.members} online={people.online} partyDate={chat?.party_date ?? null} total={people.total} truncated={people.truncated} onClose={() => setPeopleOpen(false)} onPick={(id) => nav(`/dancers/${id}`)} />
      )}
      {notifOpen && (
        <SheetView open onOpenChange={(o) => { if (!o && !notifBusy) setNotifOpen(false); }} title="Notifications" testId="party-chat-notifications-sheet" closeLabel="Dismiss">
          <div role="radiogroup" aria-label="Notifications" className="grid gap-[8px]">
            {([[false, 'On: emails and unread count'], [true, 'Muted: no emails, no unread count']] as const).map(([val, label]) => (
              <button key={label} type="button" role="radio" aria-checked={unreadQ.isSuccess && muted === val} data-testid={val ? 'party-chat-notif-muted' : 'party-chat-notif-on'} disabled={notifBusy} onClick={() => void pickMuted(val)} className={`${BTN} flex items-center gap-[10px] border border-[var(--line)] text-left disabled:opacity-60`}>
                <span aria-hidden className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border border-[var(--line)] ${unreadQ.isSuccess && muted === val ? 'bg-[var(--da-violet,#7c5cff)]' : ''}`} />
                {label}
              </button>
            ))}
          </div>
          {notifErr && <p role="alert" data-testid="party-chat-notif-error" className="m-0 mt-[8px] text-[14px]">Couldn&rsquo;t save. Try again.</p>}
        </SheetView>
      )}
      {reportId && (
        <SheetView open onOpenChange={(o) => { if (!o && !busy) { setReportId(null); setReason(null); } }} title="Report this message" testId="party-chat-report-sheet" closeLabel="Dismiss">
          <div className="mb-[12px] flex flex-wrap gap-[8px]">
            {['Spam', 'Rude or unsafe', 'Other'].map((r) => (
              <button key={r} type="button" data-testid="party-chat-reason" aria-pressed={reason === r} onClick={() => setReason(r)} className={`min-h-[44px] rounded-full border border-[var(--line)] px-[14px] text-[14px] font-bold ${reason === r ? ACCENT : ''}`}>{r}</button>
            ))}
          </div>
          <button type="button" data-testid="party-chat-report-send" disabled={busy} onClick={() => void report()} className={`${BTN} ${ACCENT} w-full disabled:opacity-60`}>Send report</button>
        </SheetView>
      )}
    </main>
  );
};

const PartyChatWithMeet = () => {
  const { chatId = '' } = useParams();
  return <MeetInChat key={chatId} chatId={chatId}>{(meet) => <PartyChatScreen {...meet} />}</MeetInChat>;
};

/** The route element (AnimatedRoutes): flag off = back to /account with zero RPC calls; signed out = the normal auth redirect. */
export const PartyChatRoute = () => (PARTY_CHAT_ENABLED() ? <AuthGuard><PartyChatWithMeet /></AuthGuard> : <Navigate to="/account" replace />);
export default PartyChatScreen;
