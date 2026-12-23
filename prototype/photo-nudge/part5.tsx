// Part 5: the one email, the stop page and the daily email line. Made-up data; nothing is sent.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { NEXT_STEP } from '@/modules/dancer-app/api/nextStep';
import { DANCER_HOME } from '@/modules/dancer-app/shell/routes';
import { state } from './fake';

export const STOP_PATH = '/photo-emails/stop';

/** The email as picked (picture MLcpGCTjrAou2NYX1EC1J1), in the style of our ticket reminder email. */
export const EmailView = () => {
  const photo = `${NEXT_STEP.photo.path}?return=${encodeURIComponent(DANCER_HOME)}`;
  return (
    <div className="mail">
      <div className="subj">Add your photo to your dancer profile</div>
      <div className="from"><span className="av">B</span><span><b>Bachata Calendar</b><small>to Maria</small></span></div>
      <p>Hi Maria, your dancer profile has no photo yet. Add one and you can say you&rsquo;re going to a night and share your page.</p>
      {/* Signed out: the site signs them in first, then opens the photo screen. */}
      <p><Link className="btn" data-testid="email-add" to={state.mode === 'signedout' ? '/auth' : photo}>Add my photo</Link></p>
      <p className="foot">We sent this once, about your Bachata Calendar profile. <Link to={STOP_PATH} data-testid="email-stop">Stop these emails</Link></p>
    </div>
  );
};

type Phase = 'loading' | 'ask' | 'saving' | 'done' | 'invalid';

/** The page behind "Stop these emails". Same shape as today's token page /erase (EraseGuestEntry.tsx). Opening it stops nothing. */
export const StopPage = () => {
  const [phase, setPhase] = useState<Phase>('loading');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setPhase(state.mode === 'error' ? 'invalid' : 'ask'), state.mode === 'slow' ? 2500 : state.mode === 'loading' ? 600000 : 0);
    return () => clearTimeout(t);
  }, []);
  const stop = () => {
    setPhase('saving');
    setFailed(false);
    setTimeout(() => {
      const bad = state.mode === 'offline';
      setFailed(bad);
      setPhase(bad ? 'ask' : 'done');
    }, 100);
  };
  return (
    <div className="stopp">
      <p className="ev-note">The site&rsquo;s top bar sits here, as today</p>
      <div className="w-full max-w-md mx-auto px-4 pt-8">
        {phase === 'loading' && <div className="text-sm text-muted-foreground">Loading...</div>}
        {phase === 'invalid' && (
          <>
            <h1 className="text-2xl font-semibold mb-2">This link does not work</h1>
            <p className="text-sm text-muted-foreground">Open the link from the email again.</p>
          </>
        )}
        {(phase === 'ask' || phase === 'saving') && (
          <>
            <h1 className="text-2xl font-semibold mb-2">Stop photo emails?</h1>
            <p className="text-sm text-muted-foreground mb-6">Ticket emails and sign-in emails still arrive.</p>
            {failed && <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 mb-4 text-sm text-destructive">That did not work. Check your connection and try again.</div>}
            <Button size="lg" className="w-full" disabled={phase === 'saving'} onClick={stop}>{phase === 'saving' ? 'Stopping...' : 'Stop these emails'}</Button>
          </>
        )}
        {phase === 'done' && (
          <>
            <h1 className="text-2xl font-semibold mb-2">Stopped</h1>
            <p className="text-sm text-muted-foreground">You will get no more photo emails. Ticket emails and sign-in emails still arrive.</p>
          </>
        )}
      </div>
    </div>
  );
};

/** The new lines in the owner's "Bachata morning" email, under SIGN-UPS. The other numbers are made up. */
const PHOTO_LINES: Record<string, [string, string]> = {
  zero: ['Photo yesterday: 0 reached, 0 picked, 0 refused (0 face, 0 wrong file), 0 saved (0 failed). Last 7 days: 0 reached, 0 picked, 0 refused (0 face, 0 wrong file), 0 saved (0 failed).', ''],
  one: ['Photo yesterday: 12 reached, 7 picked, 2 refused (1 face, 1 wrong file), 4 saved (1 failed). Last 7 days: 61 reached, 38 picked, 9 refused (6 face, 3 wrong file), 24 saved (3 failed).', 'Photo email: 45 sent, 6 of them now have a photo.'],
  error: ['Photo yesterday: 12 reached, 7 picked, 0 refused (0 face, 0 wrong file), 4 saved (0 failed). Last 7 days: 61 reached, 38 picked, 3 refused (2 face, 1 wrong file), 24 saved (1 failed).', ''],
};

export const OwnerEmail = () => {
  const [line, sent] = PHOTO_LINES[state.mode] ?? PHOTO_LINES.one;
  return (
    <div className="mail">
      <div className="subj">Bachata morning 8 Jan: one thing to do</div>
      <p className="cut">DO TODAY and NEW ORGANISERS sit here, as today</p>
      <p>SIGN-UPS<br />Yesterday: 3 new, 1 finished their profile.<br />This week so far, from 4 Jan: 4 of 6 finished (67%).<br />Not finished (this week and last): 1 with no profile, 10 with no city, dance role or photo, 11 only missing a photo, 1 part done.</p>
      <p className="new">{line}{sent && <><br />{sent}</>}</p>
      <p className="cut">MAIL sits here, as today</p>
    </div>
  );
};
