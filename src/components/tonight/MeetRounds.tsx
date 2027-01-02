// "What are you up for tonight?" as round buttons on a neon line. Show-only: same facts and callbacks as MeetCard.
import { useState } from 'react';
import { MeetFaces, MeetPic } from '@/modules/dancer-app/screens/meetup/MeetCard';
import type { MeetOption } from '@/modules/dancer-app/screens/meetup/meetTypes';

const IDEA_MAX = 40;
const PARTY = 'Meet at the party';

type Props = {
  options: MeetOption[];
  saving?: readonly string[];
  /** Nothing can be tapped: the chat has closed. */
  locked?: boolean;
  canAddIdea: boolean;
  /** The half-typed idea. The caller keeps it. */
  draft: string;
  onDraft: (text: string) => void;
  ideaError?: string | null;
  ideaNote?: string | null;
  onPick: (id: string) => void;
  onAddIdea: (text: string) => Promise<boolean>;
  onReport?: (id: string) => void;
  /** How many are in and how many open the chat. Shown once something is picked. */
  next?: { joined: number; need: number };
  /** Left out when the chat has opened: "Open the chat" is then the one button. */
  onDone?: () => void;
};

const MeetRounds = ({ options, saving = [], locked = false, canAddIdea, draft, onDraft, ideaError = null, ideaNote = null, onPick, onAddIdea, onReport, next, onDone }: Props) => {
  const [open, setOpen] = useState(draft !== '');
  const ready = draft.trim() !== '';
  const picked = options.filter((o) => o.on);
  const more = next ? next.need - next.joined : 0;
  const add = () => {
    if (ready) void onAddIdea(draft.trim()).then((taken) => { if (taken) setOpen(false); });
  };
  return (
    <div data-testid="meet-card">
      <div className="line">
        {options.map((o) => {
          // "Meet at the party (Name)": the name goes small under the label.
          const party = o.label.startsWith(PARTY) ? o.label.slice(PARTY.length).replace(/^\s*\((.*)\)$/, '$1').replace(/^\s*[:\u2013\u2014-]\s*/, '').trim() : '';
          const label = o.label.startsWith(PARTY) ? PARTY : o.label;
          return (
            <div key={o.id} className={o.on ? 'stop on' : 'stop'}>
              <button type="button" className="b" aria-label={o.label} aria-pressed={o.on} aria-busy={saving.includes(o.id) || undefined} disabled={locked || (o.on && !o.again)} data-testid={`meet-opt-${o.id}`} onClick={() => onPick(o.id)}>
                {o.on ? <>&#10003;</> : <>+</>}
              </button>
              <span className="lb">{label}{party && <small>{party}</small>}</span>
              {/* Until this one is picked: how many, and up to three blurred faces. */}
              {!o.on && o.count > 0 && (
                <span className="peek">
                  {o.faces.length > 0 && <span className="veil" aria-hidden="true">{o.faces.slice(0, 3).map((f, i) => <MeetPic key={i} face={f} />)}</span>}
                  <span className="ct">{o.count}</span>
                </span>
              )}
              {o.on && o.again && !locked && <button type="button" className="rep" data-testid={`meet-change-${o.id}`} onClick={() => onPick(o.id)}>Change party</button>}
              {o.canReport && !locked && onReport && (o.reported
                ? <span className="said" role="status">Reported</span>
                : <button type="button" className="rep" data-testid={`meet-report-${o.id}`} onClick={() => onReport(o.id)}>Report</button>)}
            </div>
          );
        })}
      </div>
      {picked.map((o) => (
        <div key={o.id} className="who">
          {picked.length > 1 && <p className="whot">{o.label}</p>}
          <MeetFaces faces={o.faces} total={o.count} />
        </div>
      ))}
      {onDone && !locked && picked.length > 0 && next && more > 0 && (
        <div className="next" role="status" data-testid="meet-next">
          <p className="nh">What happens next</p>
          <span className="dots" aria-hidden="true">{Array.from({ length: next.need }, (_, i) => <i key={i} className={i < next.joined ? 'f' : undefined} />)}</span>
          <p className="nb">{more} more {more === 1 ? 'person' : 'people'} and the chat opens.</p>
          <p className="ns">When the chat opens, it shows in the bell in your dancer app. Then sort the plan there.</p>
        </div>
      )}
      {canAddIdea && !locked && !open && (
        <button type="button" className="mine" data-testid="meet-own" onClick={() => setOpen(true)}>My own idea +</button>
      )}
      {canAddIdea && !locked && open && (
        <form className="own" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <input autoFocus={draft === ''} value={draft} maxLength={IDEA_MAX} onChange={(e) => onDraft(e.target.value)} aria-label="Your idea" placeholder="Your idea" data-testid="meet-own-input" />
          <button type="submit" disabled={!ready} data-testid="meet-own-add">Add</button>
        </form>
      )}
      {canAddIdea && !locked && open && draft !== '' && <p className="cnt" data-testid="meet-own-count">{draft.length}/{IDEA_MAX}</p>}
      {ideaNote && <p className="said" role="status" data-testid="meet-own-note">{ideaNote}</p>}
      {ideaError && <p className="err" role="alert">{ideaError}</p>}
      {locked && <p className="lockd">This chat is closed.</p>}
      {onDone && <button type="button" className="done" data-testid="meet-done" disabled={!locked && picked.length === 0} onClick={onDone}>Done</button>}
    </div>
  );
};

export default MeetRounds;
