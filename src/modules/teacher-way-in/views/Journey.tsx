// The teacher way in, new screens only, in the sign-up look. Props only: these move into the app.
// The dancer questions are not here: they are the live PosterSteps, unchanged.
import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { PosterFrame } from '@/modules/dancer-app/screens/onboarding/PosterFrame';

export type Found = { id: string; name: string; city: string; photo?: string };

export const Shell = ({ n, onBack, title, line, children }: { n?: number | string; onBack?: () => void; title: string; line?: ReactNode; children: ReactNode }) => (
  <div className="dancer-app" data-look="poster" style={{ minHeight: '100%' }}>
    <PosterFrame n={n} onBack={onBack}>
      <h1>{title}</h1>
      {line ? <p>{line}</p> : null}
      {children}
    </PosterFrame>
  </div>
);

export const Go = ({ onClick, disabled, children }: { onClick?: () => void; disabled?: boolean; children: ReactNode }) => (
  <button type="button" className="poster-signup-go" disabled={disabled} onClick={onClick} style={{ marginTop: 14 }}>{children}</button>
);
export const Quiet = ({ onClick, disabled, children }: { onClick?: () => void; disabled?: boolean; children: ReactNode }) => (
  <button type="button" className="poster-signup-q" disabled={disabled} onClick={onClick}>{children}</button>
);
export const Box = ({ label, value, onChange, ...rest }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; inputMode?: 'numeric' | 'email'; autoComplete?: string }) => (
  <label style={{ display: 'block', marginBottom: 12 }}>
    <span style={{ display: 'block', fontSize: 13, marginBottom: 6 }}>{label}</span>
    <input className="poster-signup-f" value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
  </label>
);
export const Note = ({ children }: { children: ReactNode }) => <p className="poster-signup-err" role="alert">{children}</p>;

const Thumb = ({ f, size }: { f: Found; size: number }) => f.photo
  ? <img src={f.photo} alt="" loading="lazy" style={{ width: size, height: size, borderRadius: 12, objectFit: 'cover', flex: 'none' }} />
  : <span aria-hidden="true" style={{ width: size, height: size, borderRadius: 12, background: '#e2dacb', display: 'grid', placeItems: 'center', fontWeight: 800, flex: 'none' }}>{f.name[0]}</span>;

/** S1: a popup over the live home page, in the sign-up look. Closed = home as today. */
export const HomePopup = ({ onJoin, onTeach, onClose }: { onJoin: () => void; onTeach: () => void; onClose: () => void }) => (
  <div style={{ position: 'absolute', inset: 0, zIndex: 20, display: 'flex', alignItems: 'flex-end', background: 'rgba(8,4,10,0.66)' }}>
    <div role="dialog" aria-modal="true" aria-label="Join" data-testid="join-popup" className="dancer-app" data-look="poster" style={{ position: 'relative', width: '100%', minHeight: 0, borderRadius: '22px 22px 0 0', borderTop: '3px solid #151311', padding: '26px 22px 22px' }}>
      <button type="button" aria-label="Close" data-testid="close-popup" onClick={onClose} style={{ position: 'absolute', right: 10, top: 10, width: 44, height: 44, display: 'grid', placeItems: 'center', background: 'transparent', border: 0, color: '#151311' }}>
        <X size={22} aria-hidden="true" />
      </button>
      <div className="poster-signup" style={{ minHeight: 0, padding: 0, background: 'transparent' }}>
        <h2 style={{ margin: 0, fontSize: 40, lineHeight: '40px', fontWeight: 800, letterSpacing: '-0.02em', color: '#151311' }}>Dance<br />bachata?</h2>
        <p style={{ margin: '12px 0 18px', fontSize: 16, lineHeight: '22px', color: '#6b6257' }}>Get your free dancer profile. Sign up with your email.</p>
        <button type="button" className="poster-signup-go" onClick={onJoin}>Join free</button>
        <button type="button" data-testid="teach-line" onClick={onTeach} style={{ width: '100%', minHeight: 52, marginTop: 14, borderRadius: 999, border: '2px solid #151311', background: '#fffaf0', color: '#151311', fontSize: 16, fontWeight: 800 }}>I teach: get my page</button>
      </div>
    </div>
  </div>
);

/** S2 */
export const FindYourself = ({ query, onQuery, rows, state, unsearched, onPick, onNotListed, onRetry, onBack }: { query: string; onQuery: (v: string) => void; rows: Found[]; state: 'ok' | 'loading' | 'failed'; unsearched?: boolean; onPick: (f: Found) => void; onNotListed: () => void; onRetry: () => void; onBack: () => void }) => (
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
    {state === 'ok' && query && !unsearched && !rows.length ? <p>No page with that name yet.</p> : null}
    <Go onClick={onNotListed}>I&rsquo;m not listed</Go>
  </Shell>
);

/** S3 */
export const IsThisYou = ({ teacher, taken, busy, extra, onYes, onNo, onBack, onTell }: { teacher: Found; taken?: boolean; busy?: boolean; extra?: ReactNode; onYes: () => void; onNo: () => void; /** The arrow, when it is not the same as "No". */ onBack?: () => void; onTell: () => void }) => (
  <Shell onBack={onBack ?? onNo} title={taken ? 'Someone has this page' : 'Is this you?'} line={taken ? 'This page already has an owner.' : 'This teacher page is already on the calendar. Make it yours.'}>
    <div className="poster-signup-o" style={{ textAlign: 'center', cursor: 'default', padding: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}><Thumb f={teacher} size={160} /></div>
      <b style={{ display: 'block', fontSize: 22 }}>{teacher.name}</b>
      <span>{teacher.city ? <>Teacher in {teacher.city}</> : 'Teacher'}</span>
    </div>
    {extra}
    {taken ? <Go onClick={onTell} disabled={busy}>This is me, someone else has it</Go> : <><Go onClick={onYes} disabled={busy}>Yes, this is me</Go><p className="poster-signup-why" style={{ textAlign: 'center', marginTop: 14 }}>We email you a code. No password.</p></>}
    <Quiet onClick={onNo}>No, not me</Quiet>
  </Shell>
);

export const ToldUs = ({ sent, busy, extra, words, onWords, onSend, onBack }: { sent: boolean; busy?: boolean; extra?: ReactNode; words: string; onWords: (v: string) => void; onSend: () => void; onBack: () => void }) => (
  <Shell onBack={onBack} title={sent ? 'Message sent' : 'Tell us it is you'} line={sent ? 'We check it and write back by email.' : 'We check who the page belongs to.'}>
    {sent ? <Go onClick={onBack}>Back to the calendar</Go> : <><Box label="A few words (Instagram name helps)" value={words} onChange={onWords} />{extra}<Go onClick={onSend} disabled={busy || !words.trim()}>Send</Go></>}
  </Shell>
);

/** S4 */
export const EmailCode = ({ sent, email, onEmail, code, onCode, error, busy, extra, terms, onSend, onCheck, onBack }: { sent: boolean; busy?: boolean; extra?: ReactNode; terms?: ReactNode; email: string; onEmail: (v: string) => void; code: string; onCode: (v: string) => void; error?: string; onSend: () => void; onCheck: () => void; onBack: () => void }) => (
  <Shell onBack={onBack} title={sent ? 'Enter your code' : 'What\u2019s your email?'} line={sent ? <>We&rsquo;ve emailed a code to {email}. Check your spam folder too.</> : 'We send you a code. No password.'}>
    {sent ? <Box label="Code from your email" value={code} onChange={onCode} inputMode="numeric" autoComplete="one-time-code" /> : <Box label="Your email" value={email} onChange={onEmail} inputMode="email" autoComplete="email" placeholder="you@example.com" />}
    {error ? <Note>{error}</Note> : null}
    {extra}
    <Go onClick={sent ? onCheck : onSend} disabled={busy || (sent ? !code.trim() : !email.includes('@'))}>{sent ? 'Check my code' : 'Email me a code'}</Go>
    <p className="poster-signup-why" style={{ textAlign: 'center', marginTop: 14 }}>{terms ?? 'Entering the code confirms you agree to our Terms and Privacy policy.'}</p>
  </Shell>
);

/** Not listed: the name goes on the page and on the dancer profile. */
export const TeachName = ({ n, value, busy, extra, onChange, onNext, onBack }: { n?: number | string; value: string; busy?: boolean; extra?: ReactNode; onChange: (v: string) => void; onNext: () => void; onBack: () => void }) => (
  <Shell n={n} onBack={onBack} title="What&rsquo;s your name?" line="The name your students know. It goes on your page.">
    <Box label="Your name" value={value} onChange={onChange} />
    {extra}
    <Go onClick={onNext} disabled={busy || !value.trim()}>Continue</Go>
  </Shell>
);

/** S5 */
export const TeachYears = ({ n, value, busy, extra, onChange, onNext, onSkip, onBack }: { n?: number | string; value: string; busy?: boolean; extra?: ReactNode; onChange: (v: string) => void; onNext: () => void; onSkip: () => void; onBack: () => void }) => (
  <Shell n={n} onBack={onBack} title="How long have you taught?" line="Students see this on your page.">
    <Box label="Years teaching" value={value} onChange={onChange} inputMode="numeric" />
    {extra}
    <Go onClick={onNext} disabled={busy}>Continue</Go>
    <Quiet onClick={onSkip} disabled={busy}>Skip for now</Quiet>
  </Shell>
);

/**
 * A tick list. Plain: one full row per option. With groups (the teaching styles): a small heading per group and
 * the options as pills that wrap, so a long list stays short on a phone. also = the other name of an option,
 * shown in brackets on its pill and never sent to onToggle.
 */
export const TeachList = ({ n, title, line, options, groups, also, picked, busy, extra, onToggle, onNext, onSkip, onSkipRest, onBack }: { n?: number | string; title: string; line: string; options: readonly string[]; onSkipRest?: () => void; groups?: readonly { name: string; options: readonly string[] }[]; also?: Readonly<Record<string, string>>; picked: readonly string[]; busy?: boolean; extra?: ReactNode; onToggle: (v: string) => void; onNext: () => void; onSkip?: () => void; onBack: () => void }) => (
  <Shell n={n} onBack={onBack} title={title} line={line}>
    {groups ? (
      <div role="group" aria-label={title}>
        {groups.map((g, i) => (
          <div key={g.name} role="group" aria-label={g.name}>
            <p style={{ margin: i ? '16px 0 8px' : '0 0 8px', fontSize: 13, lineHeight: '18px', fontWeight: 700, color: '#151311' }}>{g.name}</p>
            <div className="poster-signup-chips" style={{ gap: 8 }}>
              {g.options.map((o) => (
                <button key={o} type="button" role="checkbox" aria-checked={picked.includes(o)} className="poster-signup-o" onClick={() => onToggle(o)} style={{ width: 'auto', maxWidth: '100%', minHeight: 44, padding: '6px 14px', fontSize: 15, textAlign: 'left' }}>
                  {also?.[o] ? `${o} (${also[o]})` : o}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    ) : (
      <div role="group" aria-label={title}>
        {options.map((o) => (
          <button key={o} type="button" role="checkbox" aria-checked={picked.includes(o)} className="poster-signup-o" onClick={() => onToggle(o)} style={{ display: 'block', width: '100%', textAlign: 'left', minHeight: 52 }}>{o}</button>
        ))}
      </div>
    )}
    {extra}
    <Go onClick={onNext} disabled={busy || (!onSkip && picked.length === 0)}>Continue</Go>
    {!onSkip && picked.length === 0 ? <p className="poster-signup-why">Pick at least one to continue.</p> : null}
    {onSkip ? <Quiet onClick={onSkip} disabled={busy}>Skip for now</Quiet> : null}
    {onSkipRest ? <Quiet onClick={onSkipRest} disabled={busy}>Skip the rest</Quiet> : null}
  </Shell>
);

/** S7 */
export const Finished = ({ name, city, photo, facts, page, fresh, waiting, off, copied, busy, extra, onShare, onSee, onNotMe, onMessage }: { name: string; city: string; photo?: string; facts: string[]; /** The real public page, drawn under the buttons in place of the summary card. */ page?: ReactNode; fresh?: boolean; waiting?: boolean; off?: boolean; copied: boolean; busy?: boolean; extra?: ReactNode; onShare: () => void; onSee: () => void; onNotMe: () => void; onMessage: () => void }) => (
  <Shell
    title={off ? 'Nearly there' : waiting ? 'Waiting for your organiser' : 'Your page is live'}
    line={off ? 'Teacher pages are switched off for this profile. Message us and we sort it.' : waiting ? 'They say yes, then your class shows on your page.' : 'Send it to your students.'}
  >
    {page ? null : <div className="poster-signup-o" style={{ textAlign: 'center', cursor: 'default', padding: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}><Thumb f={{ id: 'me', name, city, photo }} size={140} /></div>
      <b style={{ display: 'block', fontSize: 22 }}>{name}</b>
      <span>{city ? <>Teacher in {city}</> : 'Teacher'}</span>
      {facts.map((t) => <small key={t} style={{ display: 'block' }}>{t}</small>)}
    </div>}
    {extra}
    {off ? <Go onClick={onMessage}>Message us</Go> : <Go onClick={onShare}>{copied ? 'Link copied' : 'Share my page'}</Go>}
    {/* Switched off = no public page to open. */}
    {off ? null : <Quiet onClick={onSee}>See my page</Quiet>}
    {fresh ? <Quiet onClick={onNotMe} disabled={busy}>Not me? Undo this</Quiet> : null}
    {page ? (
      <>
        <p className="poster-signup-lbl" style={{ margin: '16px 0 6px', fontSize: 14, lineHeight: '20px', fontWeight: 700 }}>This is what students see</p>
        <div data-testid="finished-page" style={{ border: '2px solid #151311', borderRadius: 14, overflow: 'hidden', textAlign: 'left' }}>{page}</div>
      </>
    ) : null}
  </Shell>
);

/** S8: the signed-in admin page the owner's email opens. */
export const UndoClaim = ({ teacher, email, state, busy, extra, onUndo }: { teacher: Found; email: string; busy?: boolean; extra?: ReactNode; state: 'ask' | 'done' | 'already' | 'denied'; onUndo: () => void }) => (
  <Shell
    title={state === 'denied' ? 'Not for this account' : state === 'ask' ? 'Undo this claim?' : state === 'done' ? 'Undone' : 'Already undone'}
    line={state === 'denied' ? 'Sign in with an admin account.' : state === 'ask' ? <>{email} now owns {teacher.name}.</> : 'The page is as it was before the claim.'}
  >
    {extra}
    {state === 'ask' ? <Go onClick={onUndo} disabled={busy}>Undo the claim</Go> : null}
  </Shell>
);
