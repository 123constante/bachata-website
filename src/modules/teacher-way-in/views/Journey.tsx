// The teacher way in, the parts kept in the live sign-up look: the home popup, years teaching, and the tick list the
// dancer questions use too (setup-profile/MoreQuestionsFlow). The joining screens are in JoinScreens.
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
