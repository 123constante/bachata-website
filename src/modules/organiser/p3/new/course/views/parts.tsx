import { useState, type ReactNode } from 'react';
import { OnBody } from '@/modules/organiser/p3/screens/OnBody';
import { Sheet } from '@/modules/organiser/p3/screens/Sheet';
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

/** A course somebody started and left: opens at the screen they left. One that is only on this phone can be thrown away. */
export function CarryOn({ name, line, onOpen, onThrow }: { name: string; line: string; onOpen: () => void; onThrow?: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <div className="nnt-block wk-block cm-carry">
      <span><b>{name}</b><small>{line}</small></span>
      <button type="button" className="p3-start-main" onClick={onOpen}>Carry on</button>
      {onThrow && <button type="button" className="p3-link cm-throw" onClick={() => setAsking(true)}>Throw it away</button>}
      {asking && onThrow && (
        <OnBody>
          <Sheet title="Throw this course away?" onClose={() => setAsking(false)}>
            <p className="p3-note">{`${name} is only on this phone. You cannot get it back.`}</p>
            <button type="button" className="p3-btn" onClick={() => setAsking(false)}>Keep it</button>
            <button type="button" className="p3-btn p3-btn-line p3-danger-t" onClick={onThrow}>Yes, throw it away</button>
          </Sheet>
        </OnBody>
      )}
    </div>
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return <p className="p3-note wk-problem" role="alert">{children}</p>;
}

/** The site said no, and trying again will not help: why, and the one next step. */
export interface Block { title: string; line: string; button?: string; onTap?: () => void }
export function Blocked({ title, line, button, onTap }: Block) {
  return (
    <div className="nnt-block wk-block" role="alert">
      <b>{title}</b>
      <small>{line}</small>
      {button && <button type="button" className="p3-start-second" style={{ marginTop: 8 }} onClick={onTap}>{button}</button>}
    </div>
  );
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
  block?: Block | null;
  /** The organiser page it goes under, when there is more than one. */
  page?: string;
  /** What was filled in from the flyer on this screen. */
  fromFlyer?: readonly string[];
  onBack: () => void;
  onNext: () => void;
  onLater: () => void;
  onSignIn: () => void;
}

export const STEPS = 6;

type TrayProps = Pick<StepProps, 'status' | 'act' | 'saved' | 'refused' | 'backIn' | 'onNext' | 'onLater'> & { next?: string; later?: string; busyWord?: string; failed?: string };

/** The two buttons at the bottom, and where the typing is kept. */
export function StepTray({ status, act, saved, refused, backIn, onNext, onLater, next = 'Next', later = 'Finish later', busyWord = 'Saving\u2026', failed = WORDS.notSaved }: TrayProps) {
  const busy = status === 'saving';
  const lost = status === 'error' ? act : status === 'offline' && refused === 'publish' ? 'next' : null;
  const drafting = act === 'later';
  // With the newest already in the draft there is nothing to keep on this phone.
  const keepHere = status === 'offline' && refused && saved !== 'site';
  return (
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
  );
}

/** One course screen: the create screens' frame, the fields, and the two buttons that stay at the bottom. */
export function CourseStep({ title, step, status, block, page, fromFlyer, onBack, onSignIn, children, ...tray }: StepProps & TrayProps & { title: string; step: number; children: ReactNode }) {
  return (
    <main className="p3-main" data-testid={`course-step-${step}`}>
      <WeekShell back="Back" onBack={onBack} title={title} small={`New course \u00b7 step ${step} of ${STEPS}`}>
        {status === 'offline' && <NoSignalBanner />}
        {status === 'signedout' && <SignInAgain onSignIn={onSignIn} />}
        {block && <Blocked {...block} />}
        {page && <p className="p3-note cm-for">For <b>{page}</b></p>}
        {!!fromFlyer?.length && (
          <div className="p3-card p3-stack-s p3-new-flyer-notes cm-flyer">
            <strong>From your flyer</strong>
            <ul className="p3-new-flyer-found">{fromFlyer.map((n) => <li key={n}>{n}</li>)}</ul>
          </div>
        )}
        <fieldset className="cm-set" disabled={status === 'saving'}>{children}</fieldset>
        <StepTray status={status} {...tray} />
      </WeekShell>
    </main>
  );
}
