// NEW screens of raffle job 2. These files only show things; in the app the data comes from the win's own read.
import { useEffect } from 'react';
import { loadGigPosterFonts } from '@/modules/dancer-app/shell/gigPosterFlag';

/** Dashboard card when the winner has no night any more: it was cancelled, or they could not come. */
export function PickAgainCard({ why, night, chooseBy, onChoose }: { why: 'cancelled' | 'gave-back'; night: string; chooseBy: string; onChoose: () => void }) {
  return (
    <section data-testid="raffle-pick-again" className="hgl pa">
      <p className="pa-hi">Good morning, Ana</p>
      <h1>{why === 'cancelled' ? `${night} is cancelled` : 'Pick your new night'}</h1>
      <div className="pa-box">
        <p>{why === 'cancelled' ? 'Your free night is safe. Pick another one.' : `You gave back ${night}. Your free night is safe.`}</p>
        <button type="button" className="da-tap" onClick={onChoose}>Choose another night</button>
        <small>Choose by {chooseBy}</small>
      </div>
    </section>
  );
}

/** "I can't come", from the email link or the card. Asks once; nothing changes until a button is tapped. */
export function CantCome({ night, title, failed, onYes, onKeep }: { night: string; title: string; failed?: boolean; onYes: () => void; onKeep: () => void }) {
  useEffect(() => { loadGigPosterFonts(); }, []);
  return (
    <main className="cc" data-testid="win-cant-come">
      <div className="cc-mid">
        <h1>Can&rsquo;t make {night}?</h1>
        <p>Your ticket for {title} stops working. You pick another night, still free.</p>
        {failed && <p role="alert" className="cc-err">That did not save. Your ticket still works. Try again.</p>}
      </div>
      <button type="button" className="cc-yes" onClick={onYes}>I can&rsquo;t come</button>
      <button type="button" className="cc-keep" onClick={onKeep}>Keep my night</button>
    </main>
  );
}

/** "I can't come" opened too late: the night has passed, or the winner is already checked in. */
export function CantNotNow({ why, onBack }: { why: 'passed' | 'scanned'; onBack: () => void }) {
  useEffect(() => { loadGigPosterFonts(); }, []);
  return (
    <main className="cc" data-testid="win-cant-not-now">
      <div className="cc-mid">
        <h1>{why === 'passed' ? 'That night has passed' : 'You are already checked in'}</h1>
        <p>There is nothing to change.</p>
      </div>
      <button type="button" className="cc-keep" onClick={onBack}>Go to my dashboard</button>
    </main>
  );
}
