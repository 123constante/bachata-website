import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { NoSignalBanner } from '@/modules/organiser/ui/StateKit';
import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';
import { WORDS } from '../courseMake';
import { Blocked, SignInAgain, STEPS, StepTray, type StepProps } from './parts';

/** The last course screen: the real page as dancers will see it, before it goes live. The page is only to look at. */
export function CourseLook({ children, lost, raffle, page, status, block, onBack, onSignIn, fromFlyer: _, ...tray }: StepProps & {
  /** The site never answered the last Publish. */
  lost: boolean;
  /** null = a free course, which has no raffle to talk about. */
  raffle: boolean | null; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    box.current?.setAttribute('inert', '');
    // The page's own bar sits right above the two buttons, however tall they are.
    const set = () => document.documentElement.style.setProperty('--cm-look-bar', `${bar.current?.offsetHeight ?? 0}px`);
    const watch = new ResizeObserver(set);
    if (bar.current) watch.observe(bar.current);
    set();
    return () => { watch.disconnect(); document.documentElement.style.removeProperty('--cm-look-bar'); };
  }, []);
  // The real page keeps its own colours, so only the top and the buttons wear the organiser theme.
  const theme = document.querySelector('.p3-frame')?.getAttribute('data-theme') ?? undefined;
  return createPortal(
    <div className="cm-look" data-testid="course-look">
      <div className="p3-theme cm-look-top" data-theme={theme}>
        <WeekShell back="Back" onBack={onBack} title="Check your page" small={`New course \u00b7 step ${STEPS} of ${STEPS}`}>
          {status === 'offline' && <NoSignalBanner />}
          {status === 'signedout' && <SignInAgain onSignIn={onSignIn} />}
          {block && <Blocked {...block} />}
          <p className="p3-note cm-saved">{!lost && <>{`Only you can see it until you tap Publish.${page ? ` It goes under ${page}.` : ''}`}<br /></>}{raffle === null ? null : raffle ? 'Raffle: On \u00b7 one free class' : 'Raffle: Off'}</p>
        </WeekShell>
      </div>
      <div className="cm-look-out"><div className="cm-look-in" tabIndex={0} role="region" aria-label="Your page"><div ref={box}>{children}</div></div></div>
      <div className="p3-theme wk cm-look-bar" data-theme={theme} ref={bar}><div className="nb-root">
          <StepTray {...tray} status={status} next="Publish" later="Save as draft" busyWord={'Publishing\u2026'} failed={lost ? WORDS.lost : WORDS.notLive} />
      </div></div>
    </div>,
    document.body,
  );
}
