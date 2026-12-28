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

export function Problem({ children }: { children: ReactNode }) {
  return <p className="p3-note wk-problem" role="alert">{children}</p>;
}

/** What every course screen gets from the flow around it. */
export interface StepProps {
  status: Status;
  /** Something is typed, so there is something to keep. */
  kept: boolean;
  onBack: () => void;
  onNext: () => void;
  onLater: () => void;
  onSignIn: () => void;
}

/** One course screen: the create screens' frame, the fields, and the two buttons that stay at the bottom. */
export function CourseStep({ title, step, step1 = false, status, kept, onBack, onNext, onLater, onSignIn, next = 'Next', later = 'Finish later', busyWord = 'Saving\u2026', failed = WORDS.notSaved, children }: StepProps & {
  title: string; step: number; step1?: boolean; next?: string; later?: string; busyWord?: string; failed?: string; children: ReactNode;
}) {
  const busy = status === 'saving';
  return (
    <main className="p3-main" data-testid={`course-step-${step}`}>
      <WeekShell back={step1 ? 'Cancel' : 'Back'} onBack={onBack} title={title} small={`New course \u00b7 step ${step} of 5`}>
        {status === 'offline' && <NoSignalBanner />}
        {status === 'signedout' && (
          <div className="nnt-block wk-block" role="alert">
            <b>Your sign-in ended. Sign in again.</b>
            <small>What you typed is kept.</small>
            <button type="button" className="p3-start-main" style={{ marginTop: 8 }} onClick={onSignIn}>Sign in</button>
          </div>
        )}
        <fieldset className="cm-set" disabled={busy}>{children}</fieldset>
        <div className="p3-tray">
          {status === 'error' && <p className="p3-error" role="alert">{failed}</p>}
          {status === 'offline' && <p className="p3-note cm-saved">{WORDS.offline}</p>}
          {status === 'idle' && kept && <p className="p3-note cm-saved">{WORDS.onPhone}</p>}
          <div className="p3-tray-row">
            <button type="button" className="p3-link" disabled={busy} onClick={onLater}>{later}</button>
            <button type="button" className="p3-btn" disabled={busy || status === 'signedout'} aria-busy={busy} onClick={onNext}>{busy ? busyWord : status === 'error' ? 'Try again' : next}</button>
          </div>
        </div>
      </WeekShell>
    </main>
  );
}
