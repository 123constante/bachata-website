import { V2Sheet } from '@/modules/organiser/p3/v2/V2Sheet';
import '@/modules/organiser/p3/v2/flyerSheet.css';
import { shortLabel } from './whenModel';

export type FromAdminStatus = 'ready' | 'saving' | 'failed' | 'lost';

/** The picture goes on one night only: the line names that night (YYYY-MM-DD key in, "Sat 19 Dec" out). */
const nightFlyerLine = (date: string): string => `It takes the place of the flyer on ${shortLabel(date)} only.`;

/** NEW (I): the flyer pasted on All Events, shown on the event it is for. Nothing changes until "Use this flyer". `night`: the one date it is for. */
export function FlyerFromAdmin({ picture, current, night, status, onUse, onClose, onPick }: {
  picture: string; /** There is a flyer now, which this one replaces. */ current: boolean; night?: string; status: FromAdminStatus; onUse: () => void; onClose: () => void; onPick: () => void;
}) {
  const lost = status === 'lost';
  return (
    <V2Sheet open title="Your pasted flyer" onClose={onClose} closeWord="Close" className="fl1">
      {lost ? (
        <>
          <p className="fl1-err" role="alert">We could not open that flyer. Choose the picture here.</p>
          <button type="button" className="fl1-btn dark" onClick={onPick}>Choose picture</button>
        </>
      ) : (
        <>
          <p className="fl1-why">{night ? nightFlyerLine(night) : current ? 'It takes the place of the flyer on this event.' : 'This event has no flyer yet.'}</p>
          <div className="fl1-prev"><img src={picture} alt="The pasted flyer" loading="lazy" /></div>
          {status === 'failed' && <p className="fl1-err" role="alert">Could not save it. Your flyer is still here.</p>}
          <button type="button" className="fl1-btn dark" disabled={status === 'saving'} aria-busy={status === 'saving'} onClick={onUse}>{status === 'saving' ? 'Saving\u2026' : 'Use this flyer'}</button>
          <button type="button" className="fl1-quiet" style={{ marginTop: 10 }} disabled={status === 'saving'} onClick={onClose}>{current ? 'Keep the old one' : 'Not now'}</button>
        </>
      )}
    </V2Sheet>
  );
}
