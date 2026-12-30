// Step 3 (look at the page, then save) and the Done screen. Copies of CourseLook and CourseDone.
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { NoSignalBanner } from '@/modules/organiser/ui/StateKit';
import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';
import { SignInAgain } from '@/modules/organiser/p3/new/course/views/parts';
import { NextTray, type NextProps } from './NextStep';

export function NextLook({ children, note, raffle, status, failed, onBack, onNext, onSignIn }: NextProps & { note: string; raffle: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    box.current?.setAttribute('inert', '');
    const set = () => document.documentElement.style.setProperty('--cm-look-bar', `${bar.current?.offsetHeight ?? 0}px`);
    const watch = new ResizeObserver(set);
    if (bar.current) watch.observe(bar.current);
    set();
    return () => { watch.disconnect(); document.documentElement.style.removeProperty('--cm-look-bar'); };
  }, []);
  const theme = document.querySelector('.p3-frame')?.getAttribute('data-theme') ?? undefined;
  return createPortal(
    <div className="cm-look" data-testid="next-look">
      <div className="p3-theme cm-look-top" data-theme={theme}>
        <WeekShell back="Back" onBack={onBack} title="Check your page" small={'New dates \u00b7 step 3 of 3'}>
          {status === 'offline' && <NoSignalBanner />}
          {status === 'signedout' && <SignInAgain onSignIn={onSignIn} />}
          <p className="p3-note cm-saved">{note}{raffle && <><br />Raffle: On &middot; the new classes have their own free class</>}</p>
        </WeekShell>
      </div>
      <div className="cm-look-out"><div className="cm-look-in" tabIndex={0} role="region" aria-label="Your page"><div ref={box}>{children}</div></div></div>
      <div className="p3-theme wk cm-look-bar" data-theme={theme} ref={bar}><div className="nb-root">
        <NextTray status={status} failed={failed} onNext={onNext} next="Save new dates" />
      </div></div>
    </div>,
    document.body,
  );
}

export function NextDone({ name, lines, again, raffle, onSee, onDates }: { name: string; lines: string[]; /** Saved before this tap. */ again?: boolean; raffle: boolean; onSee: () => void; onDates: () => void }) {
  return (
    <main className="p3-main" data-testid="next-done">
      <WeekShell back="All dates" onBack={onDates} title="New dates saved" small="Dancers can see it now">
        <div className="nnt-block wk-block">
          <b>{name}</b>
          {lines.map((l) => <small key={l}>{l}</small>)}
        </div>
        {again && <p className="p3-note" role="status">It was already saved. Your new dates are there once, not twice.</p>}
        {raffle && <p className="p3-note">The new classes have their own free class for one raffle winner.</p>}
        <div className="cm-links">
          <button type="button" className="p3-start-main" onClick={onSee}>See the page</button>
          <button type="button" className="p3-start-second" onClick={onDates}>Back to All dates</button>
        </div>
      </WeekShell>
    </main>
  );
}
