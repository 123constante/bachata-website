// Raffle after a win (job 2), moved from the approved mockup. These only show things; the data comes from the win's own read.
import { useEffect } from 'react';
import { loadGigPosterFonts } from '@/modules/dancer-app/shell/gigPosterFlag';
import './raffleNightCards.css';

/** Dashboard card when the winner has no night any more: it was cancelled, or they could not come. */
export function PickAgainCard({ why, night, chooseBy, hi, onChoose }: { why: 'cancelled' | 'gave-back'; night: string; chooseBy: string; hi: string; onChoose: () => void }) {
  return (
    <section data-testid="raffle-pick-again" className="hgl pa">
      <p className="pa-hi">{hi}</p>
      <h1>{why === 'cancelled' ? `${night} is cancelled` : 'Pick your new night'}</h1>
      <div className="pa-box">
        <p>{why === 'cancelled' ? 'Your free night is safe. Pick another one.' : `You gave back ${night}. Your free night is safe.`}</p>
        <button type="button" className="da-tap" onClick={onChoose}>Choose another night</button>
        {chooseBy && <small>Choose by {chooseBy}</small>}
      </div>
    </section>
  );
}

/** "I can't come", from the email link or the card. Asks once; nothing changes until a button is tapped. */
export function CantCome({ night, title, failed, busy, onYes, onKeep }: { night: string; title: string; failed?: boolean | 'unsure'; busy?: boolean; onYes: () => void; onKeep: () => void }) {
  useEffect(() => { loadGigPosterFonts(); }, []);
  return (
    <main className="cc" data-testid="win-cant-come">
      <div className="cc-mid">
        <h1>Can&rsquo;t make {night}?</h1>
        <p>Your ticket for {title} stops working. You pick another night, still free.</p>
        {failed && <p role="alert" className="cc-err">{failed === 'unsure' ? 'We could not check if that saved. Try again.' : 'That did not save. Your ticket still works. Try again.'}</p>}
      </div>
      <button type="button" className="cc-yes" disabled={busy} onClick={onYes}>I can&rsquo;t come</button>
      <button type="button" className="cc-keep" disabled={busy} onClick={onKeep}>Keep my night</button>
    </main>
  );
}

const NOT_NOW = { passed: 'That night has passed', scanned: 'You are already checked in', used: 'You already gave a night back' } as const;

/** "I can't come" opened too late: the night has passed, or the winner is already checked in. */
export function CantNotNow({ why, onBack }: { why: 'passed' | 'scanned' | 'used'; onBack: () => void }) {
  useEffect(() => { loadGigPosterFonts(); }, []);
  return (
    <main className="cc" data-testid="win-cant-not-now">
      <div className="cc-mid">
        <h1>{NOT_NOW[why]}</h1>
        <p>There is nothing to change.</p>
      </div>
      <button type="button" className="cc-keep" onClick={onBack}>Go to my dashboard</button>
    </main>
  );
}
