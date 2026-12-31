import './meetCard.css';
import { MeetPic } from './MeetCard';
import type { MeetFace, MeetParty } from './meetTypes';

type Props = {
  city: string;
  /** The live parties that date in that city. May be empty. */
  parties: MeetParty[];
  /** How many said "Not sure yet", with their blurred faces. */
  unsure: { count: number; faces: MeetFace[] };
  /** A party the person had picked that is no longer listed: they pick again. */
  goneName?: string | null;
  /** "tonight", or "on Saturday" for a later night. */
  when?: string;
  error?: string | null;
  onPick: (id: string | null) => void;
  /** Back to the card. Nothing is recorded. */
  onBack: () => void;
};

const Row = ({ id, name, venue, count, faces, onPick }: { id: string | null; name: string; venue?: string | null; count: number; faces: MeetFace[]; onPick: (id: string | null) => void }) => (
  <button type="button" className="opt" data-testid={`meet-party-${id ?? 'unsure'}`} onClick={() => onPick(id)}>
    <span className="nm">{name}{venue ? <small>{venue}</small> : null}</span>
    {count > 0 && faces.length > 0 && <span className="veil">{faces.slice(0, 3).map((f, i) => <MeetPic key={i} face={f} />)}</span>}
    {count > 0 && <span className="ct">{count}</span>}
  </button>
);

/** Asked only after "Meet at the party". One tap, like the card. */
const WhichParty = ({ city, parties, unsure, goneName = null, when = 'tonight', error = null, onPick, onBack }: Props) => (
  <div className="card" data-testid="meet-which-party">
    <h3>Which party?</h3>
    <p className="sub">{parties.length > 0 ? <>Parties in {city} {when}.</> : <>No party is listed in {city} {when}.</>}</p>
    {goneName && <p className="note" role="status">{goneName} is no longer listed. Pick again.</p>}
    {parties.map((p) => <Row key={p.id} id={p.id} name={p.name} venue={p.venue} count={p.count} faces={p.faces} onPick={onPick} />)}
    <Row id={null} name="Not sure yet" count={unsure.count} faces={unsure.faces} onPick={onPick} />
    {error && <p className="err" role="alert">{error}</p>}
    <button type="button" className="skip" data-testid="meet-party-back" onClick={onBack}>Back</button>
  </div>
);

export default WhichParty;
