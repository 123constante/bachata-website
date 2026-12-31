import './meetCard.css';
import { MeetFaces } from './MeetCard';
import type { MeetPlace } from './meetTypes';

const PLACE_MAX = 60;

type Props = {
  /** "After-party" */
  want: string;
  /** How many picked it when the app asked. */
  wantCount: number;
  places: MeetPlace[];
  /** The place 3 agreed on first, or null. Later places stay listed. */
  planId: string | null;
  /** The chat has closed: nothing can be tapped. */
  closed?: boolean;
  /** False once this person has added 3 places. */
  canAdd: boolean;
  /** The half-typed place. The caller keeps it, so it is still here after another tap or leaving and coming back. */
  draft: string;
  onDraft: (text: string) => void;
  placeError?: string | null;
  /** Said when the typed place was already listed and the person agreed to that one. */
  placeNote?: string | null;
  /** True when the place was taken (or matched one already listed); false keeps the typed words. */
  onAdd: (text: string) => boolean;
  onAgree: (id: string) => void;
  onReport: (id: string) => void;
};

const Place = ({ p, set, closed, onAgree, onReport }: { p: MeetPlace; set: boolean; closed: boolean; onAgree: (id: string) => void; onReport: (id: string) => void }) => (
  <div className={set ? 'plc set' : 'plc'} data-testid={`meet-place-${p.id}`}>
    <div className="top">
      {/* A typed link is shown as plain words, never as a link. */}
      <span className="nm">{p.text}<small>{p.mine ? <>You added this</> : <>{p.by} added this</>}</small></span>
      <span className="ct" aria-label={`${p.count} agree`}>{p.count}</span>
    </div>
    <MeetFaces faces={p.faces} total={p.count} />
    {!closed && (
      <div className="row">
        {p.agreed ? <p className="ok">&#10003; You agree</p> : <button type="button" className="agree" data-testid={`meet-agree-${p.id}`} onClick={() => onAgree(p.id)}>Agree</button>}
        {!p.mine && (p.reported
          ? <span className="said" role="status">Reported. Thanks.</span>
          : <button type="button" className="rep" data-testid={`meet-place-report-${p.id}`} onClick={() => onReport(p.id)}>Report</button>)}
      </div>
    )}
  </div>
);

/** The app's second post, at the time the third person agreed: the plan. Newer messages sit below it. */
export const MeetPlanPost = ({ want, place }: { want: string; place: string }) => (
  <div className="pmu" data-testid="meet-plan">
    <div className="ph"><div className="band red"><b>Plan set</b><span>{want}: {place}</span></div></div>
  </div>
);

/**
 * The app's own post in the chat once 3 picked the same thing: where? Anyone adds a place, others tap to agree, 3 set the plan.
 * It sits in the message list at the time it was posted.
 */
const MeetWhere = ({ want, wantCount, places, planId, closed = false, canAdd, draft, onDraft, placeError = null, placeNote = null, onAdd, onAgree, onReport }: Props) => {
  const ready = draft.trim() !== '';
  const plan = places.find((p) => p.id === planId) ?? null;
  const rest = places.filter((p) => p.id !== planId);
  const add = () => { if (ready) onAdd(draft.trim()); };
  return (
    <div className="pmu" data-testid="meet-where">
      <div className="ph">
        <div className="card">
          {plan ? (
            <>
              <p className="kick">The plan for tonight</p>
              <Place p={plan} set closed={closed} onAgree={onAgree} onReport={onReport} />
              {rest.length > 0 && <p className="others">Other places</p>}
            </>
          ) : (
            <>
              <p className="kick">From Bachata Calendar</p>
              <h3>{wantCount} of you want {want}. Where?</h3>
              <p className="sub">{closed ? <>No place was agreed.</> : places.length > 0 ? <>Tap a place to agree. 3 agree and the plan is set.</> : <>Add a place. 3 agree and the plan is set.</>}</p>
            </>
          )}
          {rest.map((p) => <Place key={p.id} p={p} set={false} closed={closed} onAgree={onAgree} onReport={onReport} />)}
          {!closed && canAdd && (
            <form className="own" onSubmit={(e) => { e.preventDefault(); add(); }}>
              <input value={draft} maxLength={PLACE_MAX} onChange={(e) => onDraft(e.target.value)} aria-label="Add a place" placeholder={plan ? 'Add another place' : 'Add a place'} data-testid="meet-place-input" />
              <button type="submit" disabled={!ready} data-testid="meet-place-add">Add</button>
            </form>
          )}
          {!closed && canAdd && draft !== '' && <p className="cnt" data-testid="meet-place-count">{draft.length}/{PLACE_MAX}</p>}
          {placeNote && <p className="said" role="status" data-testid="meet-place-note">{placeNote}</p>}
          {!closed && !canAdd && <p className="lockd">You have added 3 places. That is the most.</p>}
          {placeError && <p className="err" role="alert">{placeError}</p>}
          {closed && <p className="lockd">This chat is closed.</p>}
        </div>
      </div>
    </div>
  );
};

export default MeetWhere;
