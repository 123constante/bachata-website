// MOCKUP ONLY, and a NEW part that moves into src unchanged once built. Presentational: state comes in as props.
// End of the whole-event page: "More" (copy, history, group chat, old editor) and the "Admin only" group
// (featured, advertising email, posts, posts). Organisers never see the Admin only group.
import { useState } from 'react';
import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';

export type Post = { id: string; channel: string; when: string; note: string };
export type Differ = { id: string; label: string; on: boolean };
const CHANNELS = ['WhatsApp', 'Instagram', 'Story', 'Facebook', 'Newsletter', 'Other'];

type Props = {
  featured: boolean; stopped: boolean; posts: Post[]; wanted: number; chat: string;
  onFeatured: () => void; onStopped: () => void;
  onLog: (channel: string, note: string) => void; onUndo: () => void; onWanted: (n: number) => void;
  onCopy: () => void; onHistory: () => void; onChat: (link: string) => void; onOld: () => void;
};

function Toggle({ id, label, hint, on, onTap }: { id: string; label: string; hint: string; on: boolean; onTap: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="am-row" data-testid={id} onClick={onTap}>
      <span><strong>{label}</strong><em>{hint}</em></span>
      <span className={on ? 'am-pill am-on' : 'am-pill'}>{on ? 'On' : 'Off'}</span>
    </button>
  );
}

function Go({ id, label, hint, onTap }: { id: string; label: string; hint: string; onTap: () => void }) {
  return (
    <button type="button" className="am-row" data-testid={id} onClick={onTap}>
      <span><strong>{label}</strong><em>{hint}</em></span>
      <span aria-hidden>›</span>
    </button>
  );
}

export function AdminMore(p: Props) {
  const [sheet, setSheet] = useState<'copy' | 'chat' | null>(null);
  const [channel, setChannel] = useState(CHANNELS[0]);
  const [note, setNote] = useState('');
  const [link, setLink] = useState(p.chat);
  return (
    <div className="am" data-testid="am">
      <h2 className="am-head">More</h2>
      <Go id="am-copy" label="Copy this event" hint="Make a new draft like this one" onTap={() => setSheet('copy')} />
      <Go id="am-history" label="History" hint="Past nights and what was changed" onTap={p.onHistory} />
      <Go id="am-chat" label="Group chat" hint={p.chat || 'No link yet'} onTap={() => setSheet('chat')} />
      <Go id="am-old" label="Open the old editor" hint="Backup while this one is new" onTap={p.onOld} />

      <section className="am-admin">
        <h2 className="am-head am-head-admin">Admin only</h2>
        <Toggle id="am-featured" label="Featured" hint="Shows this event higher up" on={p.featured} onTap={p.onFeatured} />
        <Toggle id="am-stop" label="Stop advertising" hint="Takes it off your daily advertising email" on={p.stopped} onTap={p.onStopped} />

        <h3 className="am-sub">Posts about this event</h3>
        <div className="am-wanted">
          <span>{p.posts.length} of {p.wanted} posts done</span>
          <button type="button" className="am-small" aria-label="One post fewer" onClick={() => p.onWanted(Math.max(1, p.wanted - 1))}>−</button>
          <button type="button" className="am-small" aria-label="One post more" onClick={() => p.onWanted(p.wanted + 1)}>+</button>
        </div>
        <div className="am-chips">
          {CHANNELS.map((c) => (
            <button type="button" key={c} className="am-chip" aria-pressed={channel === c} data-testid={`am-chan-${c.toLowerCase()}`} onClick={() => setChannel(c)}>{c}</button>
          ))}
        </div>
        <label className="as-field">Note (you can leave this empty)
          <input value={note} onChange={(e) => setNote(e.target.value)} data-testid="am-note" />
        </label>
        <button type="button" className="as-go" data-testid="am-log" onClick={() => { p.onLog(channel, note.trim()); setNote(''); }}>Log a post</button>
        {p.posts.length === 0 ? <p className="am-empty">No posts yet</p> : (
          <>
            <ul className="am-log">
              {p.posts.map((x) => <li key={x.id}><strong>{x.channel}</strong> · {x.when}{x.note && <span>{x.note}</span>}</li>)}
            </ul>
            <button type="button" className="as-quiet" data-testid="am-undo" onClick={p.onUndo}>Undo the last post</button>
          </>
        )}
      </section>

      {sheet === 'copy' && (
        <V2Sheet open title="Copy this event" onClose={() => setSheet(null)} closeWord="Close" className="as-sheet">
          <p className="as-ask">A new draft with the same details and programme.</p>
          <p className="am-empty">No dates, tickets or bookings are copied. Dancers see nothing until you put it live.</p>
          <button type="button" className="as-go" data-testid="am-copy-go" onClick={() => { setSheet(null); p.onCopy(); }}>Make the copy</button>
        </V2Sheet>
      )}
      {sheet === 'chat' && (
        <V2Sheet open title="Group chat" onClose={() => setSheet(null)} closeWord="Close" className="as-sheet">
          <label className="as-field">Link to the group chat
            <input value={link} onChange={(e) => setLink(e.target.value)} data-testid="am-chat-link" />
          </label>
          <button type="button" className="as-go" data-testid="am-chat-save" onClick={() => { setSheet(null); p.onChat(link.trim()); }}>Save</button>
        </V2Sheet>
      )}
    </div>
  );
}

/** Admin's part of the one raffle box: the lock, and clearing a date set by hand. */
export function AdminRaffle(p: { locked: boolean; byHand?: Differ; priority?: boolean; onPriority?: () => void; onLocked: () => void; onClearNight: (id: string) => void }) {
  return (
    <section className="am-admin" data-testid="am-raffle">
      <h3 className="am-sub">Admin only</h3>
      <Toggle id="am-lock" label="Lock the raffle" hint="The organiser cannot change it" on={p.locked} onTap={p.onLocked} />
      {p.onPriority && <Toggle id="am-priority" label="Priority" hint="Shows first, labelled Featured, in every winner's pick list" on={p.priority === true} onTap={p.onPriority} />}
      {p.byHand && (
        <div className="am-row">
          <span><strong>Set by hand for this date</strong><em>It does not follow the default for every event</em></span>
          <button type="button" className="am-small" data-testid={`am-clear-${p.byHand.id}`} onClick={() => p.onClearNight(p.byHand!.id)}>Follow the default</button>
        </div>
      )}
    </section>
  );
}
