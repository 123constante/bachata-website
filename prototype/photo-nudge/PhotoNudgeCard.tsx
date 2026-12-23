import { Link } from 'react-router-dom';
import './photoNudgeCard.css';

type Props = {
  /** Where "Add my photo" goes: the photo screen. */
  to: string;
  /** Left out where the ask has no "Not now" (the Tickets screen). */
  onNotNow?: () => void;
  /** Runs when "Add my photo" is tapped (the locked-tab sheet closes itself). */
  onGo?: () => void;
  /** True where the column already has its own side gutters (the event page): the card is as wide as the box above it. */
  flush?: boolean;
};

/** The "Add your photo" card (look A). Home, the event page, Tickets and the locked-tab sheet all draw this one card. */
const PhotoNudgeCard = ({ to, onNotNow, onGo, flush = false }: Props) => (
  <section className={flush ? 'pn-card pn-flush' : 'pn-card'} aria-label="Add your photo" data-testid="photo-nudge-card">
    <div className="pn-face" aria-hidden="true">+</div>
    <h2 className="pn-title">Add your photo</h2>
    <p className="pn-line">Then you can say you&rsquo;re going to a night and share your page.</p>
    <Link className="pn-go" to={to} onClick={onGo} data-testid="photo-nudge-add">Add my photo</Link>
    {onNotNow && <button type="button" className="pn-later" onClick={onNotNow} data-testid="photo-nudge-not-now">Not now</button>}
  </section>
);

export default PhotoNudgeCard;
