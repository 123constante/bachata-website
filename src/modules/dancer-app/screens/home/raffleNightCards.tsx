// Raffle after a win (job 2), in the Timeline look (cream). These only show things; the data comes from the win's own read.
import { useEffect } from 'react';
import { loadGigPosterFonts } from '@/modules/dancer-app/shell/gigPosterFlag';
import '@/components/raffles/raffleTimeline.css';
import './raffleNightCards.css';

/** Dashboard card when the winner has no event any more: it was cancelled, or they could not come. */
export function PickAgainCard({ why, night, chooseBy, hi, onChoose }: { why: 'cancelled' | 'gave-back'; night: string; chooseBy: string; hi: string; onChoose: () => void }) {
  useEffect(() => { loadGigPosterFonts(); }, []);
  return (
    // Drawn edge to edge: cancel the dashboard's 12px padding; 16px below keeps "Hi <name>" off the card.
    <section data-testid="raffle-pick-again" className="rtl-d rtl-pa" style={{ margin: '-12px -12px 16px' }}>
      <div className="in">
        <p className="ey">{hi}</p>
        {/* The dashboard is narrower than the screen: without this, "Wednesday" splits mid-word at 320. */}
        <h1 style={{ fontSize: 'min(52px, calc(17vw - 15px))' }}>{why === 'cancelled' ? `${night} is cancelled` : 'Pick your new event'}</h1>
        <p className="lead">{why === 'cancelled' ? 'Your free night is safe. Pick another one.' : `You gave back ${night}. Your free night is safe.`}</p>
      </div>
      {/* Focus ring inside, in white: the app's pale ring barely shows on cream. */}
      <button type="button" className="go arr focus-visible:![outline:3px_solid_#fff] focus-visible:![outline-offset:-7px]" onClick={onChoose}>Choose another event</button>
      {chooseBy && <div className="in"><p className="fine">Choose by {chooseBy}</p></div>}
    </section>
  );
}

/** "I can't come", from the email link or the card. Asks once; nothing changes until a button is tapped. */
export function CantCome({ night, title, failed, busy, onYes, onKeep }: {
  night: string; title: string;
  /** true: the server said no. 'unsure': no answer came back, so it may or may not have saved. */
  failed?: boolean | 'unsure';
  busy?: boolean; onYes: () => void; onKeep: () => void;
}) {
  useEffect(() => { loadGigPosterFonts(); }, []);
  return (
    <main className="rtl-d rtl-cc" data-testid="win-cant-come">
      <div className="in">
        <h1>Can&rsquo;t make {night}?</h1>
        <p className="lead">Your ticket for {title} stops working. You pick another event, still free.</p>
      </div>
      {failed && <div role="alert" className="band">{failed === 'unsure' ? 'We could not check if that saved. Try again.' : 'That did not save. Your ticket still works. Try again.'}</div>}
      <button type="button" className="go arr" disabled={busy} onClick={onYes}>I can&rsquo;t come</button>
      <button type="button" className="quiet arr" disabled={busy} onClick={onKeep}>Keep my event</button>
    </main>
  );
}

const NOT_NOW = { passed: 'That night has passed', scanned: 'You are already checked in', used: 'You already gave a night back' } as const;

/** "I can't come" opened too late: the event has passed, or the winner is already checked in. */
export function CantNotNow({ why, onBack }: { why: 'passed' | 'scanned' | 'used'; onBack: () => void }) {
  useEffect(() => { loadGigPosterFonts(); }, []);
  return (
    <main className="rtl-d rtl-cc" data-testid="win-cant-not-now">
      <div className="in">
        <h1>{NOT_NOW[why]}</h1>
        <p className="lead">There is nothing to change.</p>
      </div>
      <button type="button" className="go arr" onClick={onBack}>Go to my dashboard</button>
    </main>
  );
}
