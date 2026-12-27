// The teacher way in, new screens only, in the sign-up look. Props only: these move into the app.
// The dancer questions are not here: they are the live PosterSteps, unchanged.
import type { ReactNode } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { PosterFrame } from '@/modules/dancer-app/screens/onboarding/PosterFrame';

export type Found = { id: string; name: string; city: string; photo?: string };

const Shell = ({ onBack, title, line, children }: { onBack?: () => void; title: string; line?: ReactNode; children: ReactNode }) => (
  <div className="dancer-app" data-look="poster" style={{ minHeight: '100%' }}>
    <PosterFrame onBack={onBack}>
      <h1>{title}</h1>
      {line ? <p>{line}</p> : null}
      {children}
    </PosterFrame>
  </div>
);

const Go = ({ onClick, disabled, children }: { onClick?: () => void; disabled?: boolean; children: ReactNode }) => (
  <button type="button" className="poster-signup-go" disabled={disabled} onClick={onClick} style={{ marginTop: 14 }}>{children}</button>
);
const Quiet = ({ onClick, children }: { onClick?: () => void; children: ReactNode }) => (
  <button type="button" className="poster-signup-q" onClick={onClick}>{children}</button>
);
const Box = ({ label, value, onChange, ...rest }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; inputMode?: 'numeric' | 'email' }) => (
  <label style={{ display: 'block', marginBottom: 12 }}>
    <span style={{ display: 'block', fontSize: 13, marginBottom: 6 }}>{label}</span>
    <input className="poster-signup-f" value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
  </label>
);
const Note = ({ children }: { children: ReactNode }) => <p className="poster-signup-err" role="alert">{children}</p>;

const Thumb = ({ f, size }: { f: Found; size: number }) => f.photo
  ? <img src={f.photo} alt="" style={{ width: size, height: size, borderRadius: 12, objectFit: 'cover', flex: 'none' }} />
  : <span aria-hidden="true" style={{ width: size, height: size, borderRadius: 12, background: '#e2dacb', display: 'grid', placeItems: 'center', fontWeight: 800, flex: 'none' }}>{f.name[0]}</span>;

/** S1a: signed in, or the card was closed: one slim row. */
export const HomeDoor = ({ onOpen }: { onOpen: () => void }) => (
  <button type="button" onClick={onOpen} style={{ display: 'flex', alignItems: 'center', gap: 10, width: 'calc(100% - 32px)', margin: '12px 16px', minHeight: 48, padding: '8px 14px', borderRadius: 12, border: '1px solid hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--foreground))', textAlign: 'left' }}>
    <b style={{ flex: 1, fontSize: 15 }}>Do you teach?</b>
    <span style={{ fontSize: 13, opacity: 0.75 }}>Get your page &rarr;</span>
  </button>
);

/** S1b: the live JoinAsk card (signed out) with the teacher line added. */
export const HomeCard = ({ onJoin, onTeach, onClose }: { onJoin: () => void; onTeach: () => void; onClose: () => void }) => (
  <div role="region" aria-label="Join" data-testid="join-ask" className="relative mx-4 my-3 overflow-hidden rounded-[12px] bg-primary px-[14px] pb-[4px] pt-[14px] text-black">
    <span aria-hidden="true" className="absolute right-[44px] top-[10px] rotate-[8deg] text-[54px] leading-none">&#128131;</span>
    <button type="button" aria-label="Close" data-testid="close-card" onClick={onClose} className="absolute right-0 top-0 z-10 inline-flex h-[44px] w-[44px] items-center justify-center text-black/70">
      <X className="h-[18px] w-[18px]" aria-hidden="true" />
    </button>
    <p className="relative text-[30px] font-black uppercase leading-[29px] tracking-[-0.02em]">
      Dance
      <br />
      bachata?
    </p>
    <p className="mt-[8px] text-[14px] font-semibold leading-[18px]">Get your free dancer profile. Sign up with your email.</p>
    <button type="button" onClick={onJoin} className="mt-[10px] flex h-[46px] w-full items-center justify-between rounded-[10px] bg-black px-[16px] text-[16px] font-extrabold text-primary">
      Join free
      <ArrowRight className="h-[20px] w-[20px]" aria-hidden="true" />
    </button>
    <button type="button" data-testid="teach-line" onClick={onTeach} className="flex h-[44px] w-full items-center justify-center text-[14px] font-bold text-black underline underline-offset-4">I teach: get my page</button>
  </div>
);

/** S2 */
export const FindYourself = ({ query, onQuery, rows, state, onPick, onNotListed, onRetry, onBack }: { query: string; onQuery: (v: string) => void; rows: Found[]; state: 'ok' | 'loading' | 'failed'; onPick: (f: Found) => void; onNotListed: () => void; onRetry: () => void; onBack: () => void }) => (
  <Shell onBack={onBack} title="Find yourself" line="Many teachers already have a page here. Type your name.">
    <Box label="Your name" value={query} onChange={onQuery} placeholder="For example, Carlos" />
    {state === 'loading' ? <><div className="poster-signup-sk" /><div className="poster-signup-sk" /><div className="poster-signup-sk" /></> : null}
    {state === 'failed' ? <><Note>No signal. Your text is kept.</Note><Quiet onClick={onRetry}>Try again</Quiet></> : null}
    {state === 'ok' ? rows.map((f) => (
      <button key={f.id} type="button" className="poster-signup-o" onClick={() => onPick(f)} style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left' }}>
        <Thumb f={f} size={48} />
        <span><b style={{ display: 'block' }}>{f.name}</b><small>{f.city}</small></span>
      </button>
    )) : null}
    {state === 'ok' && query && !rows.length ? <p>No page with that name yet.</p> : null}
    <Go onClick={onNotListed}>I&rsquo;m not listed</Go>
  </Shell>
);

/** S3 */
export const IsThisYou = ({ teacher, taken, onYes, onNo, onTell }: { teacher: Found; taken?: boolean; onYes: () => void; onNo: () => void; onTell: () => void }) => (
  <Shell onBack={onNo} title={taken ? 'Someone has this page' : 'Is this you?'} line={taken ? 'This page already has an owner.' : 'This teacher page is already on the calendar. Make it yours.'}>
    <div className="poster-signup-o" style={{ textAlign: 'center', cursor: 'default', padding: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}><Thumb f={teacher} size={160} /></div>
      <b style={{ display: 'block', fontSize: 22 }}>{teacher.name}</b>
      <span>Teacher in {teacher.city}</span>
    </div>
    {taken ? <Go onClick={onTell}>This is me, someone else has it</Go> : <><Go onClick={onYes}>Yes, this is me</Go><p className="poster-signup-why" style={{ textAlign: 'center', marginTop: 14 }}>We email you a code. No password.</p></>}
    <Quiet onClick={onNo}>No, not me</Quiet>
  </Shell>
);

export const ToldUs = ({ sent, words, onWords, onSend, onBack }: { sent: boolean; words: string; onWords: (v: string) => void; onSend: () => void; onBack: () => void }) => (
  <Shell onBack={onBack} title={sent ? 'Message sent' : 'Tell us it is you'} line={sent ? 'We check it and write back by email.' : 'We check who the page belongs to.'}>
    {sent ? <Go onClick={onBack}>Back to the calendar</Go> : <><Box label="A few words (Instagram name helps)" value={words} onChange={onWords} /><Go onClick={onSend} disabled={!words.trim()}>Send</Go></>}
  </Shell>
);

/** S4 */
export const EmailCode = ({ sent, email, onEmail, code, onCode, error, onSend, onCheck, onBack }: { sent: boolean; email: string; onEmail: (v: string) => void; code: string; onCode: (v: string) => void; error?: string; onSend: () => void; onCheck: () => void; onBack: () => void }) => (
  <Shell onBack={onBack} title={sent ? 'Enter your code' : 'What\u2019s your email?'} line={sent ? <>We&rsquo;ve emailed a code to {email}. Check your spam folder too.</> : 'We send you a code. No password.'}>
    {sent ? <Box label="Code from your email" value={code} onChange={onCode} inputMode="numeric" /> : <Box label="Your email" value={email} onChange={onEmail} inputMode="email" placeholder="you@example.com" />}
    {error ? <Note>{error}</Note> : null}
    <Go onClick={sent ? onCheck : onSend} disabled={sent ? !code.trim() : !email.includes('@')}>{sent ? 'Check my code' : 'Email me a code'}</Go>
    <p className="poster-signup-why" style={{ textAlign: 'center', marginTop: 14 }}>Entering the code confirms you agree to our Terms and Privacy policy.</p>
  </Shell>
);

/** Not listed: the name goes on the page and on the dancer profile. */
export const TeachName = ({ value, onChange, onNext, onBack }: { value: string; onChange: (v: string) => void; onNext: () => void; onBack: () => void }) => (
  <Shell onBack={onBack} title="What&rsquo;s your name?" line="The name your students know. It goes on your page.">
    <Box label="Your name" value={value} onChange={onChange} />
    <Go onClick={onNext} disabled={!value.trim()}>Continue</Go>
  </Shell>
);

/** S5 */
export const TeachYears = ({ value, onChange, onNext, onBack }: { value: string; onChange: (v: string) => void; onNext: () => void; onBack: () => void }) => (
  <Shell onBack={onBack} title="How long have you taught?" line="Students see this on your page.">
    <Box label="Years teaching" value={value} onChange={onChange} inputMode="numeric" />
    <Go onClick={onNext}>Continue</Go>
    <Quiet onClick={onNext}>Skip for now</Quiet>
  </Shell>
);

export const TeachList = ({ title, line, options, picked, onToggle, onNext, onBack }: { title: string; line: string; options: readonly string[]; picked: readonly string[]; onToggle: (v: string) => void; onNext: () => void; onBack: () => void }) => (
  <Shell onBack={onBack} title={title} line={line}>
    <div role="group" aria-label={title}>
      {options.map((o) => (
        <button key={o} type="button" role="checkbox" aria-checked={picked.includes(o)} className="poster-signup-o" onClick={() => onToggle(o)} style={{ display: 'block', width: '100%', textAlign: 'left', minHeight: 52 }}>{o}</button>
      ))}
    </div>
    <Go onClick={onNext}>Continue</Go>
    <Quiet onClick={onNext}>Skip for now</Quiet>
  </Shell>
);

/** S7 */
export const Finished = ({ name, city, photo, facts, fresh, waiting, off, copied, onShare, onSee, onNotMe }: { name: string; city: string; photo?: string; facts: string[]; fresh?: boolean; waiting?: boolean; off?: boolean; copied: boolean; onShare: () => void; onSee: () => void; onNotMe: () => void }) => (
  <Shell
    title={off ? 'Nearly there' : waiting ? 'Waiting for your organiser' : 'Your page is live'}
    line={off ? 'Teacher pages are switched off for this profile. Message us and we sort it.' : waiting ? 'They say yes, then your class shows on your page.' : 'Send it to your students.'}
  >
    <div className="poster-signup-o" style={{ textAlign: 'center', cursor: 'default', padding: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}><Thumb f={{ id: 'me', name, city, photo }} size={140} /></div>
      <b style={{ display: 'block', fontSize: 22 }}>{name}</b>
      <span>Teacher in {city}</span>
      {facts.map((t) => <small key={t} style={{ display: 'block' }}>{t}</small>)}
    </div>
    {off ? <Go>Message us</Go> : <Go onClick={onShare}>{copied ? 'Link copied' : 'Share my page'}</Go>}
    <Quiet onClick={onSee}>See my page</Quiet>
    {fresh ? <Quiet onClick={onNotMe}>Not me? Undo this</Quiet> : null}
  </Shell>
);

/** S8: the signed-in admin page the owner's email opens. */
export const UndoClaim = ({ teacher, email, state, onUndo }: { teacher: Found; email: string; state: 'ask' | 'done' | 'already' | 'denied'; onUndo: () => void }) => (
  <Shell
    title={state === 'denied' ? 'Not for this account' : state === 'ask' ? 'Undo this claim?' : state === 'done' ? 'Undone' : 'Already undone'}
    line={state === 'denied' ? 'Sign in with an admin account.' : state === 'ask' ? <>{email} now owns {teacher.name}.</> : 'The page is as it was before the claim.'}
  >
    {state === 'ask' ? <Go onClick={onUndo}>Undo the claim</Go> : null}
  </Shell>
);
