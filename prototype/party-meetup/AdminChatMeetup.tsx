import { useState } from 'react';
import { ArrowLeft, MessageCircle } from 'lucide-react';

// Admin's Party Chats screen (admin repo, components/admin/PartyChatAdmin.tsx) in its own look, with the meet-up parts added.
const btn = 'min-h-[40px] px-3 rounded-lg text-sm font-medium border border-slate-600 bg-slate-800 text-slate-100 disabled:opacity-50';
const dangerBtn = 'min-h-[40px] px-3 rounded-lg text-sm font-medium bg-red-600 text-white disabled:opacity-50';
const box = 'p-3 rounded-lg bg-slate-800 border border-slate-700 space-y-1';
const meta = 'flex flex-wrap gap-x-2 text-xs text-slate-400';

export type AdminPerson = { id: string; name: string; picks: string[]; removed?: boolean };
export type AdminIdea = { id: string; text: string; by: string; count: number; reports?: number; removed?: boolean };
export type AdminPlace = { id: string; text: string; by: string; count: number; plan?: boolean; reports?: number; removed?: boolean };
export type AdminMessage = { id: string; name: string; time: string; body: string; reports?: number; removed?: boolean };
export type AdminKind = 'person' | 'idea' | 'place' | 'message';

type Props = {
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
  onRemove: (kind: AdminKind, id: string) => void;
  onBack: () => void;
};

const ASK: Record<AdminKind, string> = {
  person: 'Remove this person from this chat? Their face, picks, idea and places go too.',
  idea: 'Remove this idea for everyone?',
  place: 'Remove this place for everyone?',
  message: 'Remove this message for everyone?',
};
const LABEL: Record<AdminKind, string> = { person: 'Remove from chat', idea: 'Remove idea', place: 'Remove place', message: 'Remove message' };

const AdminChatMeetup = ({ city, date, state, total, people, ideas, places, messages, onRemove, onBack }: Props) => {
  const [ask, setAsk] = useState<{ kind: AdminKind; id: string } | null>(null);
  const tools = (kind: AdminKind, id: string, removed?: boolean) => {
    if (removed) return null;
    if (ask && ask.kind === kind && ask.id === id) {
      return (
        <div role="alertdialog" aria-label={ASK[kind]} className="my-2 p-3 rounded-lg border border-amber-500 bg-amber-950/40 text-sm text-amber-100 space-y-2">
          <p className="m-0">{ASK[kind]}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={dangerBtn} data-testid="admin-confirm" onClick={() => { onRemove(kind, id); setAsk(null); }}>Confirm</button>
            <button type="button" className={btn} onClick={() => setAsk(null)}>Cancel</button>
          </div>
        </div>
      );
    }
    return <div className="flex flex-wrap gap-2 pt-1"><button type="button" className={btn} data-testid={`admin-remove-${kind}-${id}`} onClick={() => setAsk({ kind, id })}>{LABEL[kind]}</button></div>;
  };
  const gone = <span className="text-red-300">Removed</span>;
  const reports = (n?: number) => (n ? <span className="text-red-300">{n} {n === 1 ? 'report' : 'reports'}</span> : null);
  const h3 = 'text-sm font-semibold text-slate-300 pt-2';
  return (
    <div className="p-4 max-w-3xl mx-auto text-slate-100 overflow-x-hidden space-y-3" data-testid="admin-party-chat">
      <h1 className="text-xl font-bold flex items-center gap-2"><MessageCircle className="h-5 w-5" aria-hidden="true" />Party Chats</h1>
      <button type="button" className={`${btn} inline-flex items-center gap-1`} onClick={onBack}><ArrowLeft className="h-4 w-4" aria-hidden="true" />Back</button>
      <h2 className="text-lg font-semibold break-words">{city} &middot; {date} &middot; {state}</h2>
      {state === 'closed' && <p className="text-sm text-slate-400">Chat is closed: announcements are off. You can still remove things.</p>}

      <h3 className={h3}>People and picks ({total})</h3>
      {people.length === 0 && <p className="text-sm text-slate-400">Nobody has picked anything yet.</p>}
      <ul className="space-y-2 list-none p-0 m-0">
        {people.map((p) => (
          <li key={p.id} className={box}>
            <div className={meta}><span className="font-semibold text-slate-200">{p.name}</span>{p.removed && gone}</div>
            <p className={`text-sm break-words m-0 ${p.removed ? 'line-through text-slate-500' : ''}`}>{p.picks.length > 0 ? p.picks.join(', ') : 'No pick yet'}</p>
            {tools('person', p.id, p.removed)}
          </li>
        ))}
      </ul>
      {total > people.length && people.length > 0 && <p className="text-xs text-slate-400">Showing {people.length} of {total}.</p>}

      <h3 className={h3}>Own ideas</h3>
      {ideas.length === 0 && <p className="text-sm text-slate-400">No ideas yet.</p>}
      <ul className="space-y-2 list-none p-0 m-0">
        {ideas.map((i) => (
          <li key={i.id} className={box}>
            <div className={meta}><span className="font-semibold text-slate-200">{i.by}</span><span>{i.count} picked</span>{reports(i.reports)}{i.removed && gone}</div>
            <p className={`text-sm break-words m-0 ${i.removed ? 'line-through text-slate-500' : ''}`}>{i.text}</p>
            {tools('idea', i.id, i.removed)}
          </li>
        ))}
      </ul>

      <h3 className={h3}>Places</h3>
      {places.length === 0 && <p className="text-sm text-slate-400">No places yet.</p>}
      <ul className="space-y-2 list-none p-0 m-0">
        {places.map((p) => (
          <li key={p.id} className={box}>
            <div className={meta}><span className="font-semibold text-slate-200">{p.by}</span><span>{p.count} agree</span>{p.plan && !p.removed && <span className="px-2 py-0.5 rounded-full bg-emerald-700 text-white">Plan set</span>}{reports(p.reports)}{p.removed && gone}</div>
            <p className={`text-sm break-words m-0 ${p.removed ? 'line-through text-slate-500' : ''}`}>{p.text}</p>
            {tools('place', p.id, p.removed)}
          </li>
        ))}
      </ul>

      <h3 className={h3}>Messages</h3>
      {messages.length === 0 && <p className="text-sm text-slate-400">No messages yet.</p>}
      <ul className="space-y-2 list-none p-0 m-0">
        {messages.map((m) => (
          <li key={m.id} className={box}>
            <div className={meta}><span className="font-semibold text-slate-200">{m.name}</span><span>{m.time}</span>{reports(m.reports)}{m.removed && gone}</div>
            <p className={`text-sm break-words m-0 ${m.removed ? 'line-through text-slate-500' : ''}`}>{m.body}</p>
            {tools('message', m.id, m.removed)}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default AdminChatMeetup;
