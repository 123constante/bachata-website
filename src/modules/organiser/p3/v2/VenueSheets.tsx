// S6 and S7: the organiser's sheets when a venue changes. They only show things: counts, names and what a tap does are handed in.
// Same sheet parts as "Move this date" (MoveDateSheet.tsx, moveDate.css), which already asks before people are emailed.
import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';
import '@/modules/organiser/p3/v2/moveDate.css';
import './venueSheets.css';

const people = (n: number) => (n === 1 ? '1 person has a place.' : `${n.toLocaleString('en-GB')} people have a place.`);

function Sheet({ label, testid, children }: { label: string; testid: string; children: ReactNode }) {
  return createPortal(
    <div className="md-scrim" data-testid={`${testid}-scrim`}>
      <div className="md-sheet nfs" role="dialog" aria-modal="true" aria-label={label} data-testid={testid}>{children}</div>
    </div>,
    document.body,
  );
}

export type HolderCount =
  | { kind: 'counting' }
  | { kind: 'failed' }
  /** `holders` get the email. `guestList` have no contact, so the organiser is told to tell them. */
  | { kind: 'known'; holders: number; guestList: number };

/**
 * S6: asked before a venue change is saved on a date people hold a place on. Not shown at all when nobody does.
 * While the count is not known the change cannot be saved; the picked venue is kept.
 */
export function VenueConfirmSheet({ dateWords, from, to, toAddress, count, undo = false, onChange, onKeep, onRetry }: {
  dateWords: string; from: string; to: string; toAddress: string; count: HolderCount;
  /** The screen has an Undo after this save, so the sheet may say so. */
  undo?: boolean;
  onChange: () => void; onKeep: () => void; onRetry: () => void;
}) {
  return (
    <Sheet label="Change the venue" testid="venue-confirm">
      <h2>Change the venue for {dateWords}?</h2>
      <p className="md-why">{from} to <b>{to}</b>, {toAddress}</p>
      {count.kind === 'counting' && <p className="md-tell" role="status" data-testid="venue-confirm-counting">Checking who has a place&hellip;</p>}
      {count.kind === 'known' && (
        <p className="md-tell" data-testid="venue-confirm-people"><b>{people(count.holders)}</b> We will email them.</p>
      )}
      {count.kind === 'known' && count.guestList > 0 && <p className="md-warn" data-testid="venue-confirm-guests">{count.guestList} on the guest list: tell them yourself.</p>}
      {count.kind === 'known' && <p className="md-why">The email goes 10 minutes after you save.{undo && ' Undo before then and nothing is sent.'}</p>}
      {count.kind === 'failed' ? (
        <>
          <p className="md-err nfs-err" role="alert" data-testid="venue-confirm-failed">We could not check who has a place. Nothing is saved. Your venue choice is kept.</p>
          <button type="button" className="md-main" onClick={onRetry} data-testid="venue-confirm-retry">Try again</button>
        </>
      ) : (
        <button type="button" className="md-main" disabled={count.kind !== 'known'} onClick={onChange} data-testid="venue-confirm-yes">Change the venue</button>
      )}
      <button type="button" className="md-ghost" onClick={onKeep} data-testid="venue-confirm-keep">Keep {from}</button>
    </Sheet>
  );
}

/**
 * S7: after a venue change, when the date's flyer was not changed with it. Not shown when the date has no flyer.
 * The flyer from before the change is hidden from dancers until a new one is added; they see the date's title in its place.
 */
export function OldFlyerSheet({ flyerUrl, from, uploadFailed, onAdd, onRight, onKeep }: {
  flyerUrl: string; from: string; uploadFailed: boolean; onAdd: () => void;
  /** The flyer does not name the venue it left, so dancers may see it again. */
  onRight: () => void; onKeep: () => void;
}) {
  return (
    <Sheet label="Your flyer" testid="old-flyer">
      <h2>Your flyer is hidden until you add a new one</h2>
      <div className="nfs-flyer">
        <img src={flyerUrl} alt="The flyer on this date" width={64} height={80} style={{ opacity: 0.35 }} />
        <p className="md-why">It was added when this date was at {from}. Dancers see the event name in its place.</p>
      </div>
      {uploadFailed && <p className="md-err nfs-err" role="alert" data-testid="old-flyer-failed">That flyer did not upload. Your venue change is saved. Try again.</p>}
      <button type="button" className="md-main" onClick={onAdd} data-testid="old-flyer-add">{uploadFailed ? 'Try again' : 'Add new flyer'}</button>
      <button type="button" className="md-ghost" onClick={onRight} data-testid="old-flyer-right">This flyer is right</button>
      <button type="button" className="md-ghost" onClick={onKeep} data-testid="old-flyer-keep">Not now</button>
    </Sheet>
  );
}

/** S7, later: the card on the organiser's date screen while the flyer is still hidden, so both answers stay one tap away. */
export function FlyerHiddenCard({ flyerUrl, onRight, onAdd }: { flyerUrl: string; onRight: () => void; onAdd: () => void }) {
  return (
    <section className="nfc" data-testid="flyer-hidden-card" aria-label="Your flyer is hidden from dancers">
      <div className="nfc-top">
        <img src={flyerUrl} alt="The flyer on this date" width={48} height={60} />
        <p><b>Your flyer is hidden from dancers</b><span>The venue changed after it was added. Dancers see the event name in its place.</span></p>
      </div>
      <div className="nfc-acts">
        <button type="button" className="nfc-btn" onClick={onRight} data-testid="flyer-hidden-right">This flyer is right</button>
        <button type="button" className="nfc-btn nfc-main" onClick={onAdd} data-testid="flyer-hidden-add">Add new flyer</button>
      </div>
    </section>
  );
}

/**
 * S7: a venue change for every week. Dates that have their own venue keep it unless the box is ticked.
 * `holders` are the people on the dates that move, with the box off and on.
 */
export function EveryWeekSheet({ to, toAddress, ownVenueDates, moveThem, holders, holdersAll, onToggle, onChange, onKeep }: {
  to: string; toAddress: string; ownVenueDates: number; moveThem: boolean; holders: number; holdersAll: number;
  onToggle: () => void; onChange: () => void; onKeep: () => void;
}) {
  const n = moveThem ? holdersAll : holders;
  return (
    <Sheet label="Change the venue for every week" testid="every-venue">
      <h2>Change the venue for every week?</h2>
      <p className="md-why">New venue: <b>{to}</b>, {toAddress}</p>
      <p className="md-tell" data-testid="every-venue-own">
        <b>{moveThem ? `${ownVenueDates} dates with their own venue move too.` : `${ownVenueDates} dates keep their own venue.`}</b>{' '}
        {moveThem ? 'Every coming date will be at the new venue.' : 'You changed those one by one, so they stay as they are.'}
      </p>
      <label className="nfs-tick" data-testid="every-venue-move">
        <input type="checkbox" checked={moveThem} onChange={onToggle} />
        <span>Move those {ownVenueDates} dates too</span>
      </label>
      {n > 0 && <p className="md-tell" data-testid="every-venue-people"><b>{people(n)}</b> We will email them.</p>}
      <button type="button" className="md-main" onClick={onChange} data-testid="every-venue-yes">Change the venue</button>
      <button type="button" className="md-ghost" onClick={onKeep} data-testid="every-venue-keep">Cancel</button>
    </Sheet>
  );
}
