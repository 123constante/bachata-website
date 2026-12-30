// The frame of the two next-run screens: CourseStep with one button, because nothing is saved until the last tap.
import type { ReactNode } from 'react';
import { NoSignalBanner } from '@/modules/organiser/ui/StateKit';
import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';
import { SignInAgain } from '@/modules/organiser/p3/new/course/views/parts';
import { WORDS, type Status } from '@/modules/organiser/p3/new/course/courseMake';

export interface NextProps {
  /** The course's name. */
  course_name: string;
  status: Status;
  onBack: () => void;
  onNext: () => void;
  onSignIn: () => void;
  /** What a refused or lost save says. */
  failed?: string;
}

export function NextTray({ status, onNext, next = 'Next', failed = WORDS.notSaved }: Pick<NextProps, 'status' | 'onNext' | 'failed'> & { next?: string }) {
  const busy = status === 'saving';
  return (
    <div className="p3-tray">
      {status === 'error' && <p className="p3-error" role="alert">{failed}</p>}
      {status === 'offline' && <p className="p3-note cm-saved">{WORDS.offline}</p>}
      <button type="button" className="p3-btn" disabled={busy || status === 'signedout'} aria-busy={busy} onClick={onNext}>{busy ? 'Saving\u2026' : status === 'error' ? 'Try again' : next}</button>
    </div>
  );
}

export function NextStep({ title, step, course_name, status, failed, onBack, onNext, onSignIn, children }: NextProps & { title: string; step: number; children: ReactNode }) {
  return (
    <main className="p3-main" data-testid={`next-step-${step}`}>
      <WeekShell back="Back" onBack={onBack} title={title} small={`New dates \u00b7 step ${step} of 3 \u00b7 ${course_name}`}>
        {status === 'offline' && <NoSignalBanner />}
        {status === 'signedout' && <SignInAgain onSignIn={onSignIn} />}
        <fieldset className="cm-set" disabled={status === 'saving'}>{children}</fieldset>
        <NextTray status={status} failed={failed} onNext={onNext} />
      </WeekShell>
    </main>
  );
}
