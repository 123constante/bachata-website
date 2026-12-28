import type { ReactNode } from 'react';
import { NoSignalBanner } from '@/modules/organiser/ui/StateKit';
import { WeekShell } from '@/modules/organiser/p3/v2/WeekShell';
import type { Status } from '../courseMake';
import { Choice } from './parts';

export type How = 'once' | 'repeats' | 'dates' | 'course';
export type Every = 'week' | 'fortnight' | 'month';
export interface StartAnswers { what?: 'event' | 'course'; how?: How; every?: Every }
export interface StartProps {
  value: StartAnswers;
  status: Status;
  /** Why a course cannot be started, with the one next step. */
  stop?: { title: string; line?: string; button: string; onTap: () => void };
  onChange: (v: StartAnswers) => void;
  onNext: () => void;
  onFlyer: () => void;
  onBack: () => void;
}

/** Step 1's frame, Next and flyer button, the same in all three looks. */
export function StartFrame({ course, asking = false, ready, status, stop, onNext, onFlyer, onBack, children }: Omit<StartProps, 'value' | 'onChange'> & { course: boolean;
  /** Event or course is not picked yet. */
  asking?: boolean; ready: boolean; children: ReactNode }) {
  const busy = status === 'saving';
  return (
    <main className="p3-main" data-testid="p3-new-kind">
      <WeekShell back="Cancel" onBack={onBack} title={asking ? 'Add something new' : course ? 'Your course' : 'Your event'} small={asking ? 'Step 1' : course ? 'New course \u00b7 step 1 of 5' : 'New event \u00b7 step 1 of 4'}>
        {status === 'offline' && <NoSignalBanner />}
        {children}
        {stop && (
          <div className="nnt-block wk-block" role="alert">
            <b>{stop.title}</b>
            {stop.line && <small>{stop.line}</small>}
            <button type="button" className="p3-start-second" style={{ marginTop: 8 }} onClick={stop.onTap}>{stop.button}</button>
          </div>
        )}
        <p className="p3-ask-fest">Festival over several days? Coming soon.</p>
        <button type="button" className="p3-start-main p3-ask-next" disabled={!ready || busy || !!stop} aria-busy={busy} onClick={onNext}>{busy ? 'Opening\u2026' : 'Next'}</button>
        <button type="button" className="nb-add" disabled={busy} onClick={onFlyer}>Start from a flyer</button>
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
