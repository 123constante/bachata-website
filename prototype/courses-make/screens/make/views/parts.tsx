import type { ReactNode } from 'react';
import { NoSignalBanner } from '@/modules/organiser/ui/StateKit';
import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';
import '@/modules/organiser/p3/new/create.css';
import '@/modules/organiser/p3/new/whoFor.css';
import { WORDS, type Status } from '../courseMake';
import './courses.css';

/** Same button as step 1 of New event. */
export function Choice({ on, label, note, disabled, onClick }: { on: boolean; label: string; note?: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="p3-ask-choice" aria-pressed={on} disabled={disabled} onClick={onClick}>
      <b>{label}</b>
      {note && <small>{note}</small>}
    </button>
  );
}

/** Pick buttons on the course screens: the dark ones the live create screens use (Price sheet, sessions sheet). */
export function Picks<K extends string>({ id, items, on, wide, onPick, label }: { id?: string; items: readonly { key: K; label: string }[]; on: readonly K[]; wide?: boolean; onPick: (k: K) => void; label: string }) {
  return (
    <div id={id} className={`p3-chips cm-chips${wide ? ' cm-wide' : ''}`} role="group" aria-label={label}>
      {items.map((i) => <button type="button" key={i.key} aria-pressed={on.includes(i.key)} onClick={() => onPick(i.key)}>{i.label}</button>)}
    </div>
  );
}

export function SignInAgain({ onSignIn }: { onSignIn: () => void }) {
  return (
    <div className="nnt-block wk-block" role="alert">
      <b>Your sign-in ended. Sign in again.</b>
      <small>What you typed is kept. You come back to this screen.</small>
      <button type="button" className="p3-start-main" style={{ marginTop: 8 }} onClick={onSignIn}>Sign in</button>
    </div>
  );
}

/** A course somebody started and left: opens at the screen they left. */
export function CarryOn({ name, line, onOpen }: { name: string; line: string; onOpen: () => void }) {
  return (
    <div className="nnt-block wk-block cm-carry">
      <span><b>{name}</b><small>{line}</small></span>
      <button type="button" className="p3-start-main" onClick={onOpen}>Carry on</button>
    </div>
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return <p className="p3-note wk-problem" role="alert">{children}</p>;
}

/** What every course screen gets from the flow around it. */
export interface StepProps {
  status: Status;
  /** The tap that is saving, or that could not save: the one "Try again" repeats. */
  act: 'next' | 'later';
  /** Where the typing is kept: on this phone, as a draft on the site, or as a draft with newer changes on this phone only. Null when nothing is typed. */
  saved: 'phone' | 'site' | 'ahead' | null;
  /** What a tap could not do with no signal. */
  refused: 'draft' | 'publish' | null;
  /** Just signed in again and came back here. */
  backIn: boolean;
  onBack: () => void;
  onNext: () => void;
  onLater: () => void;
  onSignIn: () => void;
}

/** One course screen: the create screens' frame, the fields, and the two buttons that stay at the bottom. */
export function CourseStep({ title, step, status, act, saved, refused, backIn, onBack, onNext, onLater, onSignIn, next = 'Next', later = 'Finish later', busyWord = 'Saving\u2026', failed = WORDS.notSaved, children }: StepProps & {
  title: string; step: number; next?: string; later?: string; busyWord?: string; failed?: string; children: ReactNode;
}) {
  const busy = status === 'saving';
  const lost = status === 'error' ? act : status === 'offline' && refused === 'publish' ? 'next' : null;
  const drafting = act === 'later';
  // With the newest already in the draft there is nothing to keep on this phone.
  const keepHere = status === 'offline' && refused && saved !== 'site';
  return (
    <main className="p3-main" data-testid={`course-step-${step}`}>
      <WeekShell back="Back" onBack={onBack} title={title} small={`New course \u00b7 step ${step} of 5`}>
        {status === 'offline' && <NoSignalBanner />}
        {status === 'signedout' && <SignInAgain onSignIn={onSignIn} />}
        <fieldset className="cm-set" disabled={busy}>{children}</fieldset>
        <div className="p3-tray">
          {status === 'error' && <p className="p3-error" role="alert">{drafting ? WORDS.notDraft : failed}</p>}
          {status === 'offline' && (refused
            ? <p className="p3-error" role="alert">{refused === 'draft' ? (saved === 'ahead' ? WORDS.offlineNewest : WORDS.offlineDraft) : WORDS.offlineLive}</p>
            : <p className="p3-note cm-saved">{WORDS.offline}</p>)}
          {status === 'idle' && (backIn || saved) && <p className="p3-note cm-saved" role="status">{backIn ? WORDS.backIn : saved === 'site' ? WORDS.asDraft : WORDS.onPhone}</p>}
          <div className="p3-tray-row">
            <button type="button" className="p3-link" disabled={busy || status === 'signedout'} aria-busy={busy && drafting} onClick={onLater}>{busy && drafting ? 'Saving\u2026' : keepHere ? 'Keep it on this phone' : lost === 'later' ? 'Try again' : later}</button>
            <button type="button" className="p3-btn" disabled={busy || status === 'signedout'} aria-busy={busy && !drafting} onClick={onNext}>{busy && !drafting ? busyWord : lost === 'next' ? 'Try again' : next}</button>
          </div>
        </div>
      </WeekShell>
    </main>
  );
}
