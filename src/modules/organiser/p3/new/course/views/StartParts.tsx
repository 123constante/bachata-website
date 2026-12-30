import type { ReactNode } from 'react';
import { NoSignalBanner } from '@/modules/organiser/ui/StateKit';
import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';
import type { Status } from '@/modules/organiser/p3/new/course/courseMake';
import { CarryOn, Choice, SignInAgain } from '@/modules/organiser/p3/new/course/views/parts';

export type How = 'once' | 'repeats' | 'dates' | 'course';
export type Every = 'week' | 'fortnight' | 'month';
export interface StartAnswers { how?: How; every?: Every }
export interface StartProps {
  value: StartAnswers;
  status: Status;
  /** Why a course cannot be started, with the one next step. */
  stop?: { title: string; line?: string; button: string; onTap: () => void };
  /** Courses started before and not finished. */
  left: { key: string; name: string; line: string; onOpen: () => void; onThrow?: () => void }[];
  /** The organiser page it goes under, when there is more than one to pick from. */
  forPage?: { name: string; onChange: () => void };
  onChange: (v: StartAnswers) => void;
  onSignIn: () => void;
  onNext: () => void;
  onFlyer?: () => void;
  onBack: () => void;
  /** NEW (A): admin only. Absent = the line every organiser sees today. */
  onFestival?: () => void;
  /** NEW (F): fill the form from a link. Absent = no button. */
  onLink?: () => void;
}

/** Step 1's frame, Next and flyer button. The header never changes on a tap: how many steps there are is only said once a kind is chosen. */
export function StartFrame({ ready, status, stop, left, forPage, onNext, onFlyer, onBack, onSignIn, onFestival, onLink, children }: Omit<StartProps, 'value' | 'onChange'> & { ready: boolean; children: ReactNode }) {
  const busy = status === 'saving';
  return (
    <main className="p3-main" data-testid="p3-new-kind">
      <WeekShell back="Cancel" backTestId="org-back" onBack={onBack} title="New event or course" small="Step 1">
        {status === 'offline' && <NoSignalBanner />}
        {status === 'signedout' && <SignInAgain onSignIn={onSignIn} />}
        {forPage && <p className="p3-note cm-for">For <b>{forPage.name}</b> <button type="button" className="p3-link" onClick={forPage.onChange}>Change</button></p>}
        {left.length > 0 && (
          <section>
            <p className="wk-head cm-left-head">Not finished yet</p>
            {left.map((l) => <CarryOn key={l.key} name={l.name} line={l.line} onOpen={l.onOpen} onThrow={l.onThrow} />)}
            <p className="p3-note">Starting something new keeps {left.length > 1 ? 'these' : 'this one'} too.</p>
          </section>
        )}
        {children}
        {stop && (
          <div className="nnt-block wk-block" role="alert">
            <b>{stop.title}</b>
            {stop.line && <small>{stop.line}</small>}
            <button type="button" className="p3-start-second" style={{ marginTop: 8 }} onClick={stop.onTap}>{stop.button}</button>
          </div>
        )}
        {onFestival
          ? <button type="button" className="p3-link" style={{ minHeight: 44 }} onClick={onFestival}>Festival over several days</button>
          : <p className="p3-ask-fest">Festival over several days? Coming soon.</p>}
        <button type="button" className="p3-start-main p3-ask-next" data-testid="p3-ask-next" disabled={!ready || busy || !!stop || status === 'signedout'} aria-busy={busy} onClick={onNext}>{busy ? 'Opening\u2026' : 'Next'}</button>
        {onFlyer && <button type="button" className="nb-add" data-testid="p3-new-flyer" disabled={busy} onClick={onFlyer}>Start from a flyer</button>}
        {onLink && <button type="button" className="nb-add" data-testid="p3-new-link" disabled={busy} onClick={onLink}>Paste a link</button>}
      </WeekShell>
    </main>
  );
}

export function EveryRow({ value, onPick }: { value?: Every; onPick: (e: Every) => void }) {
  return (
    <div className="p3-ask-row">
      <Choice on={value === 'week'} label="Every week" onClick={() => onPick('week')} />
      <Choice on={value === 'fortnight'} label="Every 2 weeks" onClick={() => onPick('fortnight')} />
      <Choice on={value === 'month'} label="Every month" note="Like the first Saturday" onClick={() => onPick('month')} />
    </div>
  );
}
