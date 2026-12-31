import { useState } from 'react';
import { PersonAvatar } from '@/components/account/profiles/PersonAvatar';
import './meetCard.css';
import type { MeetFace, MeetOption } from './meetTypes';

const IDEA_MAX = 40;
const SHARP_MAX = 8;

/** A face. No photo: a plain circle with the first letter. */
export const MeetPic = ({ face }: { face: MeetFace }) => (
  <span className="pic" aria-hidden="true"><PersonAvatar photoUrl={face.photo} name={face.name} size={36} /></span>
);

/** Sharp faces with first names, then how many more. */
export const MeetFaces = ({ faces, total }: { faces: MeetFace[]; total: number }) => {
  const shown = faces.slice(0, SHARP_MAX);
  const more = total - shown.length;
  return (
    <div className="faces" data-testid="meet-faces">
      {shown.map((f, i) => <span key={`${f.name}-${i}`} className="p"><MeetPic face={f} />{f.name}</span>)}
      {more > 0 && <span className="more">+{more} more</span>}
    </div>
  );
};

type Props = {
  options: MeetOption[];
  /** "tonight", or "on Saturday" for a later night. */
  when?: string;
  /** The options being saved now: dimmed until the server answers. */
  saving?: readonly string[];
  /** Nothing can be tapped: the chat has closed. */
  locked?: boolean;
  /** The person may still add their one own idea. */
  canAddIdea: boolean;
  /** The half-typed idea. The caller keeps it, so it is still here after another tap, "Done", or leaving and coming back. */
  draft: string;
  onDraft: (text: string) => void;
  /** Shown under the idea box; the typed words stay in the box. */
  ideaError?: string | null;
  /** Said when the typed idea was already on the list and the person joined that one. */
  ideaNote?: string | null;
  onPick: (id: string) => void;
  /** True once the server took the idea (or matched one already listed); false keeps the typed words. */
  onAddIdea: (text: string) => Promise<boolean>;
  onReport?: (id: string) => void;
  /** The line at the bottom: "Not now" before any pick, "Done" after one, or nothing (the card in the chat). */
  foot: 'skip' | 'done' | 'none';
  onDone?: () => void;
  onSkip?: () => void;
};

/**
 * "What are you up for tonight?" One tap picks, and a pick cannot be taken back. Until you pick an option
 * you see only how many and up to three blurred faces; after, the faces are sharp with first names.
 */
const MeetCard = ({ options, when = 'tonight', saving = [], locked = false, canAddIdea, draft, onDraft, ideaError = null, ideaNote = null, onPick, onAddIdea, onReport, foot, onDone, onSkip }: Props) => {
  const [open, setOpen] = useState(draft !== '');
  const ready = draft.trim() !== '';
  const add = () => {
    if (ready) void onAddIdea(draft.trim()).then((taken) => { if (taken) setOpen(false); });
  };
  return (
    <div className="card" data-testid="meet-card">
      <h3>What are you up for {when}?</h3>
      <p className="sub">{locked ? <>This is what people picked.</> : <>Pick one to see who&rsquo;s in.</>}</p>
      {options.map((o) => (
        <div key={o.id}>
          <button type="button" className={o.on ? 'opt on' : 'opt'} aria-pressed={o.on} aria-busy={saving.includes(o.id) || undefined} disabled={locked || (o.on && !o.again)} data-testid={`meet-opt-${o.id}`} onClick={() => onPick(o.id)}>
            <span className="nm">{o.label}</span>
            {!o.on && o.count > 0 && o.faces.length > 0 && <span className="veil">{o.faces.slice(0, 3).map((f, i) => <MeetPic key={i} face={f} />)}</span>}
            {o.count > 0 && <span className="ct">{o.count}</span>}
          </button>
          {o.on && <MeetFaces faces={o.faces} total={o.count} />}
          {o.canReport && !locked && onReport && (o.reported
            ? <p className="said" role="status">Reported. Thanks, we&rsquo;ll look at it.</p>
            : <button type="button" className="rep" data-testid={`meet-report-${o.id}`} onClick={() => onReport(o.id)}>Report this idea</button>)}
        </div>
      ))}
      {canAddIdea && !locked && !open && (
        <button type="button" className="opt" data-testid="meet-own" onClick={() => setOpen(true)}><span className="nm">My own idea</span><span className="pl" aria-hidden="true">+</span></button>
      )}
      {canAddIdea && !locked && open && (
        <form className="own" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <input value={draft} maxLength={IDEA_MAX} onChange={(e) => onDraft(e.target.value)} aria-label="Your idea" placeholder="Your idea" data-testid="meet-own-input" />
          <button type="submit" disabled={!ready} data-testid="meet-own-add">Add</button>
        </form>
      )}
      {canAddIdea && !locked && open && draft !== '' && <p className="cnt" data-testid="meet-own-count">{draft.length}/{IDEA_MAX}</p>}
      {ideaNote && <p className="said" role="status" data-testid="meet-own-note">{ideaNote}</p>}
      {ideaError && <p className="err" role="alert">{ideaError}</p>}
      {locked && <p className="lockd">This chat is closed.</p>}
      {foot === 'done' && <button type="button" className="skip go" data-testid="meet-done" onClick={onDone}>Done</button>}
      {foot === 'skip' && <button type="button" className="skip" data-testid="meet-skip" onClick={onSkip}>Not now</button>}
    </div>
  );
};

export default MeetCard;
