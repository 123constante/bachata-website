import { useEffect, useRef } from 'react';
import { NoSignalBanner } from '@/modules/organiser/ui/StateKit';
import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';
import { SignInAgain } from '@/modules/organiser/p3/new/course/views/parts';

export type LinkStatus = 'idle' | 'reading' | 'bad' | 'notweb' | 'cap' | 'offline' | 'signedout';

/** Said under the field when a link was not read. The link stays in the field. */
const WHY: Partial<Record<LinkStatus, string>> = {
  bad: 'We could not read that link. Check it, or type the event in.',
  notweb: 'That is not a web link. A link starts with https://',
  cap: 'Link reading is used up for this month. Type the event in.',
};

/** NEW (F): paste one link, read it, then the usual form opens filled in. Full screen, because the keyboard opens. */
export function LinkScreen({ link, status, onLink, onRead, onType, onBack, onSignIn }: {
  link: string; status: LinkStatus;
  onLink: (v: string) => void; onRead: () => void; onType: () => void; onBack: () => void; onSignIn: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  const busy = status === 'reading';
  const why = WHY[status];
  return (
    <main className="p3-main" data-testid="p3-link-screen">
      <WeekShell back="Back" backTestId="org-back" onBack={onBack} title="Paste a link" small="Step 1">
        {status === 'offline' && <NoSignalBanner />}
        {status === 'signedout' && <SignInAgain onSignIn={onSignIn} />}
        <section className="p3-ask">
          <p>The page of the event, for example on Facebook or Eventbrite.</p>
          <input ref={input} type="url" inputMode="url" className="fld" aria-label="Event link" placeholder="https://" value={link} readOnly={busy}
            onChange={(e) => onLink(e.target.value)} style={{ width: '100%', minHeight: 46, fontSize: 16, padding: '0 12px', color: '#1A1A1A', background: '#FFFFFF' }} />
          {why && <p className="p3-note" role="alert">{why}</p>}
          {busy && <p className="p3-note" role="status">Reading the page. This can take half a minute.</p>}
          <p className="p3-note">We fill in what we can. Prices are not read from links.</p>
        </section>
        {status !== 'cap' && (
          <button type="button" className="p3-start-main p3-ask-next" disabled={!link.trim() || busy || status === 'offline' || status === 'signedout'} aria-busy={busy} onClick={onRead}>{busy ? 'Reading\u2026' : 'Fill the form'}</button>
        )}
        <button type="button" className={status === 'cap' ? 'p3-start-main p3-ask-next' : 'nb-add'} disabled={busy} onClick={onType}>Type it in instead</button>
      </WeekShell>
    </main>
  );
}
