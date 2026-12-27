import '@/pages/bringBack.css';

type Props = { signedInAs: string; hint: string; busy: boolean; failed: boolean; onSwitch: () => void; onHome: () => void };

/** The email button was tapped while signed in as another account (same choices as the invite screen). */
export const WrongAccount = ({ signedInAs, hint, busy, failed, onSwitch, onHome }: Props) => (
  <div className="bb bb-app" data-testid="wrong-account">
    <div className="bb-band"><h1>Wrong<br />account?</h1></div>
    <div className="bb-pad">
      <p>You&rsquo;re signed in as <b>{signedInAs}</b>. This reminder is for <b>{hint}</b>.</p>
      {failed && <div role="alert" className="bb-err">That did not work. Check your connection and try again.</div>}
      <button type="button" className="bb-go" data-testid="wrong-switch" disabled={busy} onClick={onSwitch}>Sign out and continue</button>
      <button type="button" className="bb-line" data-testid="wrong-home" onClick={onHome}>Go to Bachata Calendar</button>
    </div>
  </div>
);
