import { createPortal } from 'react-dom';
import '@/modules/organiser/p3/v2/moveDate.css';
import '@/modules/organiser/p3/v2/venueSheets.css';

/** NEW (E): asked after a price, time or venue is changed on one date. Only shows things. */
export function WhichDatesSheet({ what, day, from, to, onwards, keeps, booked, busy, problem, onPick, onSave, onClose }: {
  what: 'price' | 'time' | 'venue';
  /** The date that was changed, as words. */
  day: string; from: string; to: string;
  onwards: boolean;
  /** Later dates that have their own price, time or venue: they keep it. */
  keeps: string[];
  booked: number; busy: boolean; problem: string | null;
  onPick: (onwards: boolean) => void; onSave: () => void; onClose: () => void;
}) {
  const own = `${keeps.length === 1 ? '1 later date has' : `${keeps.length} later dates have`} a different ${what}`;
  return createPortal(
    <div className="md-scrim">
      <div className="md-sheet nfs" role="dialog" aria-modal="true" aria-label="Which dates?">
        <h2>Which dates?</h2>
        <p className="md-why">{`${what[0].toUpperCase()}${what.slice(1)}: ${from} to `}<b>{to}</b></p>
        <label className="nfs-tick">
          <input type="radio" name="which-dates" disabled={busy} checked={!onwards} onChange={() => onPick(false)} />
          <span>{`Only ${day}`}</span>
        </label>
        <label className="nfs-tick">
          <input type="radio" name="which-dates" disabled={busy} checked={onwards} onChange={() => onPick(true)} />
          <span>{`${day} and every date after it`}</span>
        </label>
        {onwards && <p className="md-tell">{`Dates before ${day} do not change. Cancelled dates stay cancelled.`}{keeps.length > 0 && <> <b>{`${own} (${keeps.join(', ')}).`}</b> {keeps.length === 1 ? 'It keeps it.' : 'They keep it.'}</>}</p>}
        {booked > 0 && what !== 'price' && <p className="md-tell"><b>{`${booked} ${booked === 1 ? 'person has' : 'people have'} a place.`}</b> We will email them.</p>}
        {booked > 0 && what === 'price' && <p className="md-tell">People who already paid keep the price they paid.</p>}
        {problem && <p className="md-tell" role="alert" style={{ color: '#b3261e' }}>{problem}</p>}
        <button type="button" className="md-main" disabled={busy} aria-busy={busy} onClick={onSave}>{busy ? 'Saving\u2026' : 'Save'}</button>
        <button type="button" className="md-ghost" disabled={busy} onClick={onClose}>Cancel</button>
      </div>
    </div>,
    document.body,
  );
}
