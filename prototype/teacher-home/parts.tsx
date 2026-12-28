// Small show-only parts shared by the four teacher-area screens. White look only
// (.claude/rules/dashboard-look.md); the shared dark parts are left alone.
import { useEffect, type ReactNode } from 'react';
import { ChevronLeft, X } from 'lucide-react';

/** THE one orange button of a screen. */
export const Go = ({ children, onClick, disabled, testid, shake }: { children: ReactNode; onClick?: () => void; disabled?: boolean; testid?: string; shake?: boolean }) => (
  <button type="button" className={`th-go${shake ? ' th-shake' : ''}`} onClick={onClick} disabled={disabled} data-testid={testid}>{children}</button>
);

/** Every other action: a quiet text link. */
export const Quiet = ({ children, onClick, danger, center, disabled, testid }: { children: ReactNode; onClick?: () => void; danger?: boolean; center?: boolean; disabled?: boolean; testid?: string }) => (
  <button type="button" className={`th-quiet${danger ? ' th-danger' : ''}${center ? ' th-center' : ''}`} onClick={onClick} disabled={disabled} data-testid={testid}>{children}</button>
);

export const Tag = ({ tone, children }: { tone?: 'ok' | 'warn' | 'role' | 'here'; children: ReactNode }) => <span className="th-tag" data-tone={tone}>{children}</span>;

/** Photo, or the first letter on the area's colour. */
export const Face = ({ photo, name, className = 'th-face' }: { photo?: string; name: string; className?: string }) =>
  photo ? <img className={className} src={photo} alt="" /> : <span className={className} aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>;

/** A soft ring that fills with THE one measure. The words beside it say the same thing, so it is hidden from screen readers. */
export const Ring = ({ filled, total, size = 60, children }: { filled: number; total: number; size?: number; children?: ReactNode }) => {
  const r = (size - 6) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="th-ring" style={{ width: size, height: size }} data-testid="ring">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="th-ring-track" cx={size / 2} cy={size / 2} r={r} />
        {filled > 0 && total > 0 ? <circle className="th-ring-fill" cx={size / 2} cy={size / 2} r={r} strokeDasharray={`${c * Math.min(1, filled / total)} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} /> : null}
      </svg>
      {children}
    </span>
  );
};

/** Top of every area screen: back link, which area this is, the screen's name. */
export const Masthead = ({ back, onBack, eyebrow, title, lead, backDisabled }: { back?: string; onBack?: () => void; eyebrow: string; title: string; lead?: ReactNode; backDisabled?: boolean }) => (
  <div className="th-col th-mast">
    {back ? <button type="button" className="th-back" onClick={onBack} disabled={backDisabled} data-testid="back"><ChevronLeft size={20} aria-hidden="true" />{back}</button> : <div style={{ height: 12 }} />}
    <p className="th-eyebrow"><i aria-hidden="true" />{eyebrow}</p>
    <h1 className="th-h1">{title}</h1>
    {lead ? <p className="th-lead">{lead}</p> : null}
  </div>
);

/** A bottom sheet. Closes on the veil, the X and Escape. */
export const Sheet = ({ title, sub, onClose, children, testid, role }: { title: string; sub?: ReactNode; onClose: () => void; children: ReactNode; testid?: string; role?: string }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="th th-veil" data-look={document.documentElement.dataset.look} data-role={role} onClick={onClose} style={{ background: 'rgba(0,0,0,0.5)' }}>
      <div className="th-sheet" role="dialog" aria-modal="true" aria-label={title} data-testid={testid} onClick={(e) => e.stopPropagation()}>
        <div className="th-grab" aria-hidden="true" />
        <div className="th-sheet-head">
          <h2>{title}</h2>
          <button type="button" className="th-x" onClick={onClose} aria-label="Close" data-testid="sheet-close"><X size={22} aria-hidden="true" /></button>
        </div>
        {sub ? <p className="th-sheet-sub">{sub}</p> : null}
        {children}
      </div>
    </div>
  );
};

/** The standard "something is in the way" card: one line of what happened, one button for what to do. */
export const StateCard = ({ title, line, action, onAction, testid }: { title: string; line: string; action: string; onAction?: () => void; testid?: string }) => (
  <div className="th-card th-state" data-testid={testid}>
    <h2>{title}</h2>
    <p>{line}</p>
    <Go onClick={onAction}>{action}</Go>
  </div>
);

export const BLOCKED = {
  signedOut: { title: 'You are signed out', line: 'Sign in again to see and change your details. You come straight back to this screen.', action: 'Sign in' },
  noProfile: { title: 'Your dancer profile comes first', line: 'Your teacher and DJ details sit on your dancer profile. Finish it, then come back to add them.', action: 'Finish your dancer profile' },
} as const;

export const Skeleton = ({ rows = 3, label }: { rows?: number; label: string }) => (
  <div role="status" aria-label={label} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
    {Array.from({ length: rows }, (_, i) => <div key={i} className="th-skel" style={{ height: i === 0 ? 96 : 64 }} />)}
  </div>
);

export const Toast = ({ children }: { children: ReactNode }) => <div className="th th-toast" data-look={document.documentElement.dataset.look} style={{ background: 'transparent' }} role="status"><span>{children}</span></div>;
