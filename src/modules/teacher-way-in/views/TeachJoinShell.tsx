// The one frame of every joining screen (find yourself, the questions, the invites and the claim links): a title bar, one
// big line, one main thing, and the buttons at the bottom. Props only. Drawn in docs/design/teacher-area-redraw/journey.html.
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './teachJoin.css';

/** Back on a screen that is an end: the page before, or the calendar when the link was the first page opened. */
export const useGoBack = () => {
  const navigate = useNavigate();
  return () => (((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0 ? navigate(-1) : navigate('/'));
};

type ShellProps = {
  /** The title bar. Empty = the big line is the page's heading. */
  bar?: string;
  /** Where this question is in the journey ("4 of 9"): a small word at the end of the bar. */
  n?: number | string;
  onBack?: () => void;
  big?: ReactNode;
  line?: ReactNode;
  /** The round picture over the big line: a photo or a letter (face), or a drawn sign (icon). */
  face?: { name: string; photo?: string | null };
  icon?: ReactNode;
  children?: ReactNode;
  foot?: ReactNode;
};

export const TeachJoinShell = ({ bar = '', n, onBack, big, line, face, icon, children, foot }: ShellProps) => {
  const Big = bar ? 'h2' : 'h1';
  const round = face || icon;
  return (
    <div className="tj" data-testid="teacher-join-screen">
      <div className="tj-bar">
        {onBack ? (
          <button type="button" className="tj-back" data-testid="onboarding-back" aria-label="Back" onClick={onBack}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
        ) : null}
        {bar ? <h1>{bar}</h1> : null}
        {n ? <span className="tj-n" data-testid="poster-step" aria-label={typeof n === 'string' ? n.replace(/^(?=\d)/, 'Step ') : `Step ${n} of 9`}>{typeof n === 'string' ? n : `${n} of 9`}</span> : null}
      </div>
      {big || line || round ? (
        <div className={round ? 'tj-one' : undefined}>
          {face ? (face.photo ? <img className="tj-ring tj-full" src={face.photo} alt="" /> : <span className="tj-ring tj-full" aria-hidden="true">{face.name.trim()[0]?.toUpperCase() ?? ''}</span>) : null}
          {icon ? <span className="tj-ring" aria-hidden="true">{icon}</span> : null}
          {big ? <Big className="tj-big">{big}</Big> : null}
          {line ? <p className="tj-line">{line}</p> : null}
        </div>
      ) : null}
      {children}
      {foot ? <div className="tj-foot">{foot}</div> : null}
    </div>
  );
};

type Tap = { onClick?: () => void; to?: string; disabled?: boolean; children: ReactNode };
const tap = (className: string) => ({ onClick, to, disabled, children }: Tap) => (to
  ? <Link to={to} className={className}>{children}</Link>
  : <button type="button" className={className} disabled={disabled} onClick={onClick}>{children}</button>);
/** The one orange button. */
export const JoinGo = tap('tj-go');
export const JoinQuiet = tap('tj-quiet');

export const JoinErr = ({ children }: { children: ReactNode }) => (children ? <p className="tj-err" role="alert">{children}</p> : null);
export const Tick = () => <>&#10003;</>;

/** The pale rows while something loads. */
export const JoinWait = ({ label = 'Loading' }: { label?: string }) => (
  <div className="tj-card" role="status" aria-label={label}><div className="tj-row" /><div className="tj-row" /><div className="tj-row" /></div>
);

export const JoinBox = ({ label, value, onChange, error, ...rest }: { label: string; value: string; onChange: (v: string) => void; error?: string | null; placeholder?: string; inputMode?: 'numeric' | 'email' | 'tel'; autoComplete?: string; maxLength?: number; 'data-testid'?: string; onEnter?: () => void }) => {
  const { onEnter, ...box } = rest;
  return (
    <div>
      <label className="tj-label">
        <span>{label}</span>
        <input className="tj-f" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={error ? true : undefined} onKeyDown={onEnter ? (e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); onEnter(); } } : undefined} {...box} />
      </label>
      {error ? <p className="tj-err" role="alert">{error}</p> : null}
    </div>
  );
};

type Choice = { value: string; label?: ReactNode; testId?: string };
/** Pills that wrap. kind: tick = any number, one = a choice of one, press = one or none. */
export const Chips = ({ label, hideLabel, options, on, pick, kind = 'tick' }: { label: string; hideLabel?: boolean; options: readonly Choice[]; on: (v: string) => boolean; pick: (v: string) => void; kind?: 'tick' | 'one' | 'press' }) => (
  <div role={kind === 'one' ? 'radiogroup' : 'group'} aria-label={label}>
    {hideLabel ? null : <p className="tj-lab">{label}</p>}
    <div className="tj-chips">
      {options.map((o) => (
        <button
          key={o.value} type="button" className="tj-chip" data-testid={o.testId} onClick={() => pick(o.value)}
          {...(kind === 'press' ? { 'aria-pressed': on(o.value) } : { role: kind === 'one' ? 'radio' : 'checkbox', 'aria-checked': on(o.value) })}
        >{o.label ?? o.value}</button>
      ))}
    </div>
  </div>
);
