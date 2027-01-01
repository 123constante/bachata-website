// The joining screens: one thing per screen, one orange button. Props only, nothing here reads or saves.
import type { ReactNode } from 'react';
import { Chips, JoinBox, JoinErr, JoinGo, JoinQuiet, JoinWait, TeachJoinShell, Tick, useGoBack } from './TeachJoinShell';
import type { Found } from './Journey';

export const MessageUs = ({ href }: { href: string }) => (
  <a className="tj-quiet" href={href} target="_blank" rel="noopener noreferrer">Message us<span className="sr-only"> (opens WhatsApp in a new tab)</span></a>
);
const AGAIN = 'Try again';

export const FindYourself = ({ query, onQuery, searching, error, offline, onFind, onNotListed, onLeave }: { query: string; onQuery: (v: string) => void; searching: boolean; error?: string | null; offline?: boolean; onFind: () => void; onNotListed: () => void; onLeave: () => void }) => (
  <TeachJoinShell
    bar="Find yourself" big="What is your name?" line="Many teachers already have a page here."
    foot={<>
      <JoinGo onClick={onFind} disabled={searching}>{offline ? AGAIN : 'Find my page'}</JoinGo>
      <JoinQuiet onClick={onNotListed}>I&rsquo;m not listed</JoinQuiet>
      <JoinQuiet onClick={onLeave}>Back to the calendar</JoinQuiet>
    </>}
  >
    <JoinBox label="Your name" value={query} onChange={onQuery} maxLength={80} placeholder="For example, Carlos" onEnter={onFind} error={error} />
    {searching ? <JoinWait label="Searching" /> : null}
  </TeachJoinShell>
);

/** What the search found: pick yourself, or none of them. */
export const Results = ({ rows, onPick, onNotListed, onBack }: { rows: Found[]; onPick: (f: Found) => void; onNotListed: () => void; onBack: () => void }) => (rows.length === 0 ? (
  <TeachJoinShell bar="Find yourself" onBack={onBack} big="No page with that name yet." line="We can make one for you." foot={<JoinGo onClick={onNotListed}>I&rsquo;m not listed</JoinGo>} />
) : (
  <TeachJoinShell bar="Find yourself" onBack={onBack} big="Is one of these you?" foot={<JoinQuiet onClick={onNotListed}>I&rsquo;m not listed</JoinQuiet>}>
    <div className="tj-card">
      {rows.map((f) => (
        <button key={f.id} type="button" className="tj-row" onClick={() => onPick(f)}>
          <span><b>{f.name}</b>{f.city ? <small>{f.city}</small> : null}</span><i aria-hidden="true">&rsaquo;</i>
        </button>
      ))}
    </div>
  </TeachJoinShell>
));

export const IsThisYou = ({ teacher, taken, busy, error, offline, onYes, onNo, onBack, onTell }: { teacher: Found; taken?: boolean; busy?: boolean; error?: string | null; offline?: boolean; onYes: () => void; onNo: () => void; onBack: () => void; onTell: () => void }) => (
  <TeachJoinShell
    bar={taken ? 'Someone has this page' : 'Is this you?'} onBack={onBack} face={teacher} big={teacher.name}
    line={taken ? 'This page already has an owner.' : 'This teacher page is already on the calendar. Make it yours.'}
    foot={<>
      {taken
        ? <JoinGo onClick={onTell} disabled={busy}>This is me, someone else has it</JoinGo>
        : <><JoinGo onClick={onYes} disabled={busy}>{offline ? AGAIN : 'Yes, this is me'}</JoinGo><p className="tj-small tj-c">We email you a code. No password.</p></>}
      <JoinQuiet onClick={onNo}>No, not me</JoinQuiet>
    </>}
  >
    <JoinErr>{error}</JoinErr>
  </TeachJoinShell>
);

export const TellUs = ({ words, onWords, busy, error, offline, help, onSend, onBack }: { words: string; onWords: (v: string) => void; busy?: boolean; error?: string | null; offline?: boolean; help: ReactNode; onSend: () => void; onBack: () => void }) => (
  <TeachJoinShell
    onBack={onBack} big="Tell us it is you" line="We check who the page belongs to."
    foot={<><JoinGo onClick={onSend} disabled={busy || !words.trim()}>{offline ? AGAIN : 'Next'}</JoinGo>{help}</>}
  >
    <label className="tj-label">
      <span>A few words (Instagram name helps)</span>
      <textarea className="tj-f" value={words} maxLength={280} onChange={(e) => onWords(e.target.value)} />
    </label>
    <JoinErr>{error}</JoinErr>
  </TeachJoinShell>
);

/** The one "sent" screen: nothing more to do here. */
export const TellSentScreen = ({ onDone }: { onDone: () => void }) => (
  <TeachJoinShell icon={<Tick />} big="Message sent" line="We check it and write back by email." foot={<JoinGo onClick={onDone}>Back to the calendar</JoinGo>} />
);

type Step = { busy?: boolean; error?: string | null; /** No signal: the button says so. */ again?: boolean; help: ReactNode; terms: ReactNode; onBack: () => void };
export const EmailStep = ({ email, onEmail, busy, error, again, help, terms, onSend, onBack }: Step & { email: string; onEmail: (v: string) => void; onSend: () => void }) => (
  <TeachJoinShell
    bar="Your email" onBack={onBack} big="What is your email?" line="We send you a code. No password."
    foot={<><JoinGo onClick={onSend} disabled={busy}>{again ? AGAIN : 'Email me a code'}</JoinGo><p className="tj-small tj-c">{terms}</p>{help}</>}
  >
    <JoinBox label="Your email" value={email} onChange={onEmail} maxLength={254} inputMode="email" autoComplete="email" placeholder="you@example.com" onEnter={onSend} error={error} />
  </TeachJoinShell>
);
/** wait = seconds before another code can be sent. */
export const CodeStep = ({ email, code, onCode, busy, error, again, resent, wait, resending, help, terms, onCheck, onResend, onBack }: Step & { email: string; code: string; onCode: (v: string) => void; resent?: boolean; wait: number; resending?: boolean; onCheck: () => void; /** Left out once the code was right: no second one is needed. */ onResend?: () => void }) => (
  <TeachJoinShell
    bar="Check your email" onBack={onBack} big="Enter your code" line={<>We&rsquo;ve emailed a code to {email}. Check your spam folder too.</>}
    foot={<>
      <JoinGo onClick={onCheck} disabled={busy || !code.trim()}>{again ? AGAIN : 'Check my code'}</JoinGo>
      <p className="tj-small tj-c">{terms}</p>
      {onResend ? <JoinQuiet onClick={onResend} disabled={resending || wait > 0}>{wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}</JoinQuiet> : null}
      {help}
    </>}
  >
    <JoinBox label="Code from your email" value={code} onChange={onCode} inputMode="numeric" autoComplete="one-time-code" onEnter={onCheck} error={error} />
    {resent ? <p className="tj-line" role="status">We sent a new code.</p> : null}
  </TeachJoinShell>
);

/** A refusal only we can sort out. */
export const Refused = ({ text, help, onBack }: { text: string; help: string; onBack: () => void }) => (
  <TeachJoinShell
    bar="Not done" onBack={onBack} big="We could not do that" line={<span role="alert">{text}</span>}
    foot={<><a className="tj-go" href={help} target="_blank" rel="noopener noreferrer">Message us<span className="sr-only"> (opens WhatsApp in a new tab)</span></a><JoinQuiet to="/">Back to the calendar</JoinQuiet></>}
  />
);

type Question = { n?: number | string; busy?: boolean; extra?: ReactNode; help: ReactNode; onNext: () => void; onBack: () => void };
/** Not listed: the name goes on the page and on the dancer profile. */
export const TeachName = ({ n, value, busy, extra, help, onChange, onNext, onBack }: Question & { value: string; onChange: (v: string) => void }) => (
  <TeachJoinShell bar="About you" n={n} onBack={onBack} big={<>What&rsquo;s your name?</>} line="The name your students know. It goes on your page." foot={<><JoinGo onClick={onNext} disabled={busy}>Next</JoinGo>{help}</>}>
    <JoinBox label="Your name" value={value} onChange={onChange} maxLength={80} placeholder="For example, Carlos" onEnter={onNext} />
    {extra}
  </TeachJoinShell>
);

/** also = the other name of an option, shown in brackets and never sent. onNo = only while nothing was made yet. */
export const TeachStyles = ({ n, groups, also, picked, busy, extra, onToggle, onNo, onNext, onBack }: Omit<Question, 'help'> & { groups: readonly { name: string; options: readonly string[] }[]; also: Readonly<Record<string, string>>; picked: readonly string[]; onToggle: (v: string) => void; onNo?: () => void }) => (
  <TeachJoinShell bar="About you" n={n} onBack={onBack} big="What do you teach?" line="Tick everything you teach." foot={<JoinGo onClick={onNext} disabled={busy}>Next</JoinGo>}>
    {onNo ? <JoinQuiet onClick={onNo} disabled={busy}>No, I do not teach</JoinQuiet> : null}
    {groups.map((g) => <Chips key={g.name} label={g.name} options={g.options.map((o) => ({ value: o, label: also[o] ? `${o} (${also[o]})` : o }))} on={(v) => picked.includes(v)} pick={onToggle} />)}
    {extra}
  </TeachJoinShell>
);

export const NotATeacher = ({ help, onDone }: { help: ReactNode; onDone: () => void }) => (
  <TeachJoinShell bar="Not a teacher" big="No problem." line="We have not made a teacher area. Your dancer area stays as it is." foot={<><JoinGo onClick={onDone}>Go to my dancer area</JoinGo>{help}</>} />
);

/** The end: it only confirms. */
export const Finished = ({ name, photo, onContinue }: { name: string; photo?: string; onContinue: () => void }) => (
  <TeachJoinShell bar={'You\u2019re in'} face={{ name, photo }} big="Your page is live" foot={<JoinGo onClick={onContinue}>Continue</JoinGo>} />
);
export const PageOff = ({ line = 'Your teacher page is switched off, so this was not saved.', help, onDone }: { line?: string; help: string; onDone: () => void }) => (
  <TeachJoinShell
    bar="Not saved" onBack={useGoBack()} big={line} line="Message us and we will help."
    foot={<><a className="tj-go" href={help} target="_blank" rel="noopener noreferrer">Message us<span className="sr-only"> (opens WhatsApp in a new tab)</span></a><JoinQuiet onClick={onDone}>Done</JoinQuiet></>}
  />
);

/** Before the teacher area opens: say why a question comes first. */
export const GateScreen = ({ count, help, onAnswer, onBack }: { count: number; help: ReactNode; onAnswer: () => void; onBack: () => void }) => (
  <TeachJoinShell
    bar={count === 1 ? 'One question first' : 'A few questions first'} onBack={onBack}
    big={count === 1 ? 'Answer one question, then your teacher area opens.' : 'Answer a few questions, then your teacher area opens.'} line="You come straight back."
    foot={<><JoinGo onClick={onAnswer}>{count === 1 ? 'Answer it' : 'Answer them'}</JoinGo>{help}</>}
  />
);

/** The signed-in admin page the owner's email opens. */
export const UndoClaim = ({ state, email, teacher, busy, error, help, onUndo, onSignIn }: { state: 'ask' | 'done' | 'already' | 'denied' | 'missing'; email: string; teacher: string; busy?: boolean; error?: string | null; help: ReactNode; onUndo: () => void; onSignIn: () => void }) => {
  if (state === 'missing') return <TeachJoinShell big="No claim here" line="This link does not match a claim. Open the newest email again." foot={<JoinGo to="/">Go to Bachata Calendar</JoinGo>} />;
  if (state === 'denied') return <TeachJoinShell bar="Undo claim" big="Not for this account" line="Sign in with an admin account." foot={<><JoinErr>{error}</JoinErr><JoinGo onClick={onSignIn} disabled={busy}>Sign in</JoinGo></>} />;
  if (state === 'ask') return (
    <TeachJoinShell bar="Undo claim" big="Undo this claim?" line={<>{email} now owns {teacher}.</>} foot={<><JoinErr>{error}</JoinErr><JoinGo onClick={onUndo} disabled={busy}>Undo the claim</JoinGo>{help}</>} />
  );
  return <TeachJoinShell bar="Undo claim" big={state === 'done' ? 'Undone' : 'Already undone'} line="The page is as it was before the claim." foot={<JoinGo to="/">Go to Bachata Calendar</JoinGo>} />;
};
