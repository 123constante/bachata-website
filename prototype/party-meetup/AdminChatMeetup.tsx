import { useState } from 'react';
import { ArrowLeft, MessageCircle } from 'lucide-react';

// Admin's Party Chats screen (admin repo, components/admin/PartyChatAdmin.tsx): every control it has today, in its own look,
// with the meet-up parts added (picks, own ideas, places, and reports of ideas and places). Shows only: all data comes in as props.
const btn = 'min-h-[40px] px-3 rounded-lg text-sm font-medium border border-slate-600 bg-slate-800 text-slate-100 disabled:opacity-50';
const dangerBtn = 'min-h-[40px] px-3 rounded-lg text-sm font-medium bg-red-600 text-white disabled:opacity-50';
const box = 'p-3 rounded-lg bg-slate-800 border border-slate-700 space-y-1';
const meta = 'flex flex-wrap gap-x-2 text-xs text-slate-400';
const field = 'min-h-[40px] px-2 rounded bg-slate-900 border border-slate-600 text-sm';
const ANNOUNCE_MAX = 500;

export type AdminPerson = { id: string; name: string; picks: string[]; removed?: boolean; banned?: boolean };
type Reported = { reports?: number; reporter?: string; reason?: string; reportTime?: string; removed?: boolean };
export type AdminIdea = Reported & { id: string; text: string; by: string; count: number };
export type AdminPlace = Reported & { id: string; text: string; by: string; count: number; plan?: boolean };
export type AdminMessage = Reported & { id: string; name: string; time: string; body: string; announcement?: boolean };
export type AdminKind = 'person' | 'idea' | 'place' | 'message';
export type AdminThing = 'idea' | 'place' | 'message';
export type AdminChatRow = { id: string; city: string; date: string; dateKey?: string; state: 'open' | 'closed'; messages: number; openReports: number };
export type AdminReport = { id: string; kind: AdminThing; itemId: string; chatId: string; body: string; from: string; reporter: string; time: string; reason?: string };

type Props = {
  view: 'list' | 'chat';
  tab: 'chats' | 'reports';
  /** yyyy-mm-dd, or '' for every date. */
  filterDate: string;
  openOnly: boolean;
  /** null while the list loads. Already filtered by the date and the tick box. */
  chats: AdminChatRow[] | null;
  reports: AdminReport[];
  error: string | null;
  toast: string | null;
  unbanResult: string | null;
  /** The chat that is open (view = chat). */
  city: string;
  /** "Thu 31 Dec" */
  date: string;
  state: 'open' | 'closed';
  /** Total people in the chat (the list below may be shorter). */
  total: number;
  people: AdminPerson[];
  ideas: AdminIdea[];
  places: AdminPlace[];
  messages: AdminMessage[];
  hasOlder: boolean;
  onTab: (tab: 'chats' | 'reports') => void;
  onFilterDate: (date: string) => void;
  onOpenOnly: (on: boolean) => void;
  onOpenChat: (chatId: string) => void;
  onBack: () => void;
  onUnban: (profileId: string) => void;
  onRemove: (kind: AdminKind, id: string) => void;
  /** Ban the person (by first name here; by profile id in the app) from every party chat. */
  onBan: (name: string, reason: string) => void;
  onDismiss: (kind: AdminThing, id: string) => void;
  onLoadOlder: () => void;
  onLoadMore: () => void;
  onAnnounce: (text: string) => void;
};

type Ask = { act: AdminKind | 'ban'; id: string; at: string };
const ASK: Record<Ask['act'], string> = {
  person: 'Remove this person from this chat? Their face, picks, idea and places go too.',
  idea: 'Remove this idea for everyone?',
  place: 'Remove this place for everyone?',
  message: 'Remove this message for everyone?',
  ban: 'Ban this person from ALL party chats?',
};
const REMOVE: Record<AdminThing, string> = { idea: 'Remove idea', place: 'Remove place', message: 'Remove message' };

const AdminChatMeetup = (p: Props) => {
  const [ask, setAsk] = useState<Ask | null>(null);
  const [banReason, setBanReason] = useState('');
  const [announce, setAnnounce] = useState('');
  const [announceErr, setAnnounceErr] = useState<string | null>(null);
  const [unbanId, setUnbanId] = useState('');
  const closed = p.state === 'closed';

  const confirm = () => {
    if (!ask) return;
    if (ask.act === 'ban') p.onBan(ask.id, banReason.trim());
    else p.onRemove(ask.act, ask.id);
    setAsk(null);
    setBanReason('');
  };
  /** The yes/no bar, under the row whose button was tapped. */
  const bar = (at: string) => ask && ask.at === at && (
    <div role="alertdialog" aria-label={ASK[ask.act]} className="my-2 p-3 rounded-lg border border-amber-500 bg-amber-950/40 text-sm text-amber-100 space-y-2">
      <p className="m-0">{ASK[ask.act]}</p>
      {ask.act === 'ban' && (
        <input aria-label="Ban reason" placeholder="Reason (optional)" maxLength={200} value={banReason} onChange={(e) => setBanReason(e.target.value)} className={`w-full ${field}`} data-testid="admin-ban-reason" />
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={dangerBtn} data-testid="admin-confirm" onClick={confirm}>Confirm</button>
        <button type="button" className={btn} data-testid="admin-cancel" onClick={() => { setAsk(null); setBanReason(''); }}>Cancel</button>
      </div>
    </div>
  );
  const tap = (act: Ask['act'], id: string, at: string, label: string, testid: string) => (
    <button type="button" className={btn} data-testid={testid} onClick={() => { setAsk({ act, id, at }); setBanReason(''); }}>{label}</button>
  );
  const gone = <span className="text-red-300">Removed</span>;
  const count = (n?: number) => (n ? <span className="text-red-300">{n} {n === 1 ? 'report' : 'reports'}</span> : null);
  const why = (r: Reported) => (r.reports && !r.removed ? (
    <p className="text-xs text-slate-300 break-words m-0">Reported by {r.reporter ?? 'Unknown'}{r.reports > 1 ? <> and {r.reports - 1} more</> : null}{r.reason ? <> &middot; Reason: {r.reason}</> : null}</p>
  ) : null);
  const dismiss = (kind: AdminThing, id: string, r: Reported) => (r.reports && !r.removed
    ? <button type="button" className={btn} data-testid={`admin-dismiss-${kind}-${id}`} onClick={() => p.onDismiss(kind, id)}>Dismiss</button>
    : null);
  const errorBox = p.error && <div role="alert" className="p-3 rounded-lg bg-red-950 border border-red-700 text-red-200 text-sm break-words">{p.error}</div>;
  const h3 = 'text-sm font-semibold text-slate-300 pt-2';
  const struck = (off?: boolean) => `text-sm break-words m-0 ${off ? 'line-through text-slate-500' : ''}`;

  let body: React.ReactNode;
  if (p.view === 'chat') {
    body = (
      <div className="space-y-3">
        <button type="button" className={`${btn} inline-flex items-center gap-1`} data-testid="admin-back" onClick={() => { setAsk(null); setAnnounce(''); setAnnounceErr(null); p.onBack(); }}><ArrowLeft className="h-4 w-4" aria-hidden="true" />Back</button>
        <h2 className="text-lg font-semibold break-words">{p.city} &middot; {p.date} &middot; {p.state}</h2>
        {errorBox}

        <h3 className={h3}>People and picks ({p.total})</h3>
        {p.people.length === 0 && <p className="text-sm text-slate-400">Nobody has joined yet.</p>}
        <ul className="space-y-2 list-none p-0 m-0">
          {p.people.map((x) => (
            <li key={x.id} className={box}>
              <div className={meta}><span className="font-semibold text-slate-200">{x.name}</span>{x.banned ? <span className="text-red-300">Banned</span> : x.removed && gone}</div>
              <p className={struck(x.removed)}>{x.picks.length > 0 ? x.picks.join(', ') : 'No pick yet'}</p>
              {!x.removed && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {tap('person', x.id, `person-${x.id}`, 'Remove from chat', `admin-remove-person-${x.id}`)}
                  {tap('ban', x.name, `person-${x.id}`, 'Ban from all party chats', `admin-ban-person-${x.id}`)}
                </div>
              )}
              {bar(`person-${x.id}`)}
            </li>
          ))}
        </ul>
        {p.total > p.people.length && p.people.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs text-slate-400 m-0">Showing {p.people.length} of {p.total}.</p>
            <button type="button" className={btn} data-testid="admin-more" onClick={p.onLoadMore}>Load more</button>
          </div>
        )}

        <h3 className={h3}>Own ideas</h3>
        {p.ideas.length === 0 && <p className="text-sm text-slate-400">No ideas yet.</p>}
        <ul className="space-y-2 list-none p-0 m-0">
          {p.ideas.map((x) => (
            <li key={x.id} className={box}>
              <div className={meta}><span className="font-semibold text-slate-200">{x.by}</span><span>{x.count} picked</span>{count(x.reports)}{x.removed && gone}</div>
              <p className={struck(x.removed)}>{x.text}</p>
              {why(x)}
              {!x.removed && <div className="flex flex-wrap gap-2 pt-1">{tap('idea', x.id, `idea-${x.id}`, REMOVE.idea, `admin-remove-idea-${x.id}`)}{dismiss('idea', x.id, x)}</div>}
              {bar(`idea-${x.id}`)}
            </li>
          ))}
        </ul>

        <h3 className={h3}>Places</h3>
        {p.places.length === 0 && <p className="text-sm text-slate-400">No places yet.</p>}
        <ul className="space-y-2 list-none p-0 m-0">
          {p.places.map((x) => (
            <li key={x.id} className={box}>
              <div className={meta}><span className="font-semibold text-slate-200">{x.by}</span><span>{x.count} agree</span>{x.plan && !x.removed && <span className="px-2 py-0.5 rounded-full bg-emerald-700 text-white">Plan set</span>}{count(x.reports)}{x.removed && gone}</div>
              <p className={struck(x.removed)}>{x.text}</p>
              {why(x)}
              {!x.removed && <div className="flex flex-wrap gap-2 pt-1">{tap('place', x.id, `place-${x.id}`, REMOVE.place, `admin-remove-place-${x.id}`)}{dismiss('place', x.id, x)}</div>}
              {bar(`place-${x.id}`)}
            </li>
          ))}
        </ul>

        <h3 className={h3}>Messages</h3>
        {p.hasOlder && p.messages.length > 0 && <button type="button" className={btn} data-testid="admin-older" onClick={p.onLoadOlder}>Load older</button>}
        {p.messages.length === 0 && <p className="text-sm text-slate-400">No messages yet.</p>}
        <ul className="space-y-2 list-none p-0 m-0">
          {p.messages.map((m) => (
            <li key={m.id} className={box}>
              <div className={meta}>
                <span className="font-semibold text-slate-200">{m.name}</span><span>{m.time}</span>
                {m.announcement && <span className="text-sky-300">Announcement</span>}
                {m.removed && gone}
                {count(m.reports)}
              </div>
              <p className={struck(m.removed)}>{m.body}</p>
              {why(m)}
              {!m.announcement && !m.removed && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {tap('message', m.id, `message-${m.id}`, REMOVE.message, `admin-remove-message-${m.id}`)}
                  {dismiss('message', m.id, m)}
                  {tap('person', m.name.toLowerCase(), `message-${m.id}`, 'Remove from chat', `admin-kick-${m.id}`)}
                  {tap('ban', m.name, `message-${m.id}`, 'Ban from all party chats', `admin-ban-${m.id}`)}
                </div>
              )}
              {bar(`message-${m.id}`)}
            </li>
          ))}
        </ul>

        <div className="space-y-2 pt-2 border-t border-slate-700">
          <textarea aria-label="Announcement" rows={3} value={announce} disabled={closed} maxLength={ANNOUNCE_MAX} onChange={(e) => { setAnnounce(e.target.value); setAnnounceErr(null); }} placeholder="Announcement to this chat" className="w-full px-2 py-2 rounded bg-slate-900 border border-slate-600 text-sm" data-testid="admin-announce-input" />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>{announce.length}/{ANNOUNCE_MAX}</span>
            {closed && <span>Chat is closed: announcements are off.</span>}
          </div>
          {announceErr && <p role="alert" className="text-sm text-red-300 m-0">{announceErr}</p>}
          <button type="button" className={btn} disabled={closed} data-testid="admin-announce" onClick={() => { const t = announce.trim(); if (!t) { setAnnounceErr('Write the announcement first.'); return; } p.onAnnounce(t); setAnnounce(''); }}>Post announcement</button>
        </div>
      </div>
    );
  } else if (p.tab === 'chats') {
    body = (
      <div className="space-y-3">
        {errorBox}
        {p.chats === null && !p.error && <p className="text-sm text-slate-400">Loading&hellip;</p>}
        {p.chats && p.chats.length === 0 && <p className="text-sm text-slate-400">{p.openOnly || p.filterDate ? <>No party chats match. Clear the date or the tick box to see them all.</> : <>No party chats yet.</>}</p>}
        <ul className="space-y-2 list-none p-0 m-0">
          {(p.chats ?? []).map((c) => (
            <li key={c.id}>
              <button type="button" data-testid={`admin-chat-${c.id}`} onClick={() => { setAsk(null); p.onOpenChat(c.id); }} className="w-full min-h-[48px] text-left p-3 rounded-lg bg-slate-800 border border-slate-700 flex flex-wrap items-center gap-2 text-slate-100">
                <span className="font-semibold break-words">{c.city}</span>
                <span className="text-sm text-slate-300">{c.date}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${c.state === 'open' ? 'bg-emerald-700' : 'bg-slate-600'}`}>{c.state}</span>
                {c.messages > 0 && <span className="text-xs text-slate-400">{c.messages} {c.messages === 1 ? 'message' : 'messages'}</span>}
                {c.openReports > 0 && <span className="text-xs px-2 py-0.5 rounded-full bg-red-600 text-white">{c.openReports} open {c.openReports === 1 ? 'report' : 'reports'}</span>}
              </button>
            </li>
          ))}
        </ul>
        <div className="pt-3 border-t border-slate-700 space-y-2">
          <h3 className="text-sm font-semibold m-0">Unban a person</h3>
          <div className="flex gap-2">
            <input aria-label="Profile id" placeholder="Profile id" value={unbanId} onChange={(e) => setUnbanId(e.target.value)} className={`flex-1 min-w-0 ${field}`} data-testid="admin-unban-input" />
            <button type="button" className={btn} disabled={!unbanId.trim()} data-testid="admin-unban" onClick={() => p.onUnban(unbanId.trim())}>Unban</button>
          </div>
          {p.unbanResult && <p className="text-sm text-slate-300 break-words m-0" role="status">{p.unbanResult}</p>}
        </div>
      </div>
    );
  } else {
    body = (
      <div className="space-y-3">
        {errorBox}
        {p.reports.length === 0 && !p.error && <p className="text-sm text-slate-400">No open reports.</p>}
        <ul className="space-y-2 list-none p-0 m-0">
          {p.reports.map((r) => (
            <li key={r.id} className={box}>
              <div className={meta}><span className="text-sky-300">{r.kind === 'idea' ? 'Own idea' : r.kind === 'place' ? 'Place' : 'Message'}</span></div>
              <p className="text-sm break-words m-0">{r.body}</p>
              <p className="text-xs text-slate-400 break-words m-0">From {r.from} &middot; reported by {r.reporter} &middot; {r.time}</p>
              {r.reason && <p className="text-xs text-slate-300 break-words m-0">Reason: {r.reason}</p>}
              <div className="flex flex-wrap gap-2 pt-1">
                {tap(r.kind, r.itemId, r.id, REMOVE[r.kind], `admin-report-remove-${r.id}`)}
                <button type="button" className={btn} data-testid={`admin-report-dismiss-${r.id}`} onClick={() => p.onDismiss(r.kind, r.itemId)}>Dismiss</button>
                <button type="button" className={btn} data-testid={`admin-report-open-${r.id}`} onClick={() => { setAsk(null); p.onTab('chats'); p.onOpenChat(r.chatId); }}>Open chat</button>
              </div>
              {bar(r.id)}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="p-4 max-w-3xl mx-auto text-slate-100 overflow-x-hidden space-y-3" data-testid="admin-party-chat">
      <h1 className="text-xl font-bold flex items-center gap-2"><MessageCircle className="h-5 w-5" aria-hidden="true" />Party Chats</h1>
      {p.view === 'list' && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <input type="date" aria-label="Party date" value={p.filterDate} onChange={(e) => p.onFilterDate(e.target.value)} className={field} data-testid="admin-date" />
            <label className="flex items-center gap-2 text-sm min-h-[40px]">
              <input type="checkbox" checked={p.openOnly} onChange={(e) => p.onOpenOnly(e.target.checked)} data-testid="admin-open-only" />
              Open reports only
            </label>
          </div>
          <div className="flex gap-2">
            <button type="button" className={`${btn} ${p.tab === 'chats' ? 'ring-2 ring-sky-500' : ''}`} aria-pressed={p.tab === 'chats'} data-testid="admin-tab-chats" onClick={() => p.onTab('chats')}>Chats</button>
            <button type="button" className={`${btn} ${p.tab === 'reports' ? 'ring-2 ring-sky-500' : ''}`} aria-pressed={p.tab === 'reports'} data-testid="admin-tab-reports" onClick={() => p.onTab('reports')}>Reports{p.reports.length > 0 ? <> ({p.reports.length})</> : null}</button>
          </div>
        </>
      )}
      {body}
      {p.toast && <div role="status" data-testid="admin-toast" className="fixed left-1/2 bottom-4 -translate-x-1/2 max-w-[calc(100%-32px)] px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-medium shadow-lg">{p.toast}</div>}
    </div>
  );
};

export default AdminChatMeetup;
