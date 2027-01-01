// Show-only parts of the cream dancer screens. No data, no saves: everything comes in as props.
import type { ReactNode } from 'react';

export type Card = { name: string; line: string; photo?: string };

export const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) => (
  <button type="button" className={on ? 'chip on' : 'chip'} aria-pressed={on} onClick={onClick}>
    {on ? <>&#10003;&nbsp;</> : null}{children}
  </button>
);

export const Btn = ({ cls = 'red', off, onClick, children }: { cls?: string; off?: boolean; onClick?: () => void; children: ReactNode }) => (
  <button type="button" className={`btn ${cls}`} disabled={off} onClick={onClick}>{children}</button>
);

export const Face = ({ card, empty, node }: { card: Card; empty?: boolean; /** The page's own picture, in place of the card's. */ node?: ReactNode }) => (
  <div className={empty && !node ? 'face empty' : 'face'} data-testid={empty && !node && !card.photo ? 'face-empty' : undefined}>
    {node || (card.photo ? <img src={card.photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : empty ? <Ghost /> : (card.name.trim()[0] || '?').toUpperCase())}
  </div>
);

const Ghost = () => (
  <svg viewBox="0 0 100 120" fill="none" stroke="#a39a8c" strokeWidth="3" strokeDasharray="6 5">
    <path d="M8 120c0-24 19-36 42-36s42 12 42 36" /><ellipse cx="50" cy="48" rx="20" ry="25" />
  </svg>
);

export const Who = ({ card }: { card: Card }) => (
  <>
    <div className="name">{card.name.trim() || 'Your name'}</div>
    <p className="role">{card.line || 'Your dancer card'}</p>
  </>
);

/** The name badge at the top of a question. `slot` is the gap this question fills. */
export const Badge = ({ card, slot, full }: { card: Card; slot?: string; full?: boolean }) => (
  <>
    <div className="strap" /><div className="clip" />
    <div className="badge">
      <Face card={card} />
      <div><Who card={card} />{slot ? <span className={full ? 'slot full' : 'slot'}>{slot}</span> : null}</div>
    </div>
  </>
);

/** Back, "3 of 7", the screen, and the buttons held at the bottom. */
export const Frame = ({ onBack, count, error, foot, children }: { onBack?: () => void; count?: string; error?: boolean; foot?: ReactNode; children: ReactNode }) => (
  <>
    {onBack ? <button type="button" className="back" onClick={onBack}>&larr; Back</button> : null}
    {count ? <span className="count">{count}</span> : null}
    {children}
    <div className="foot">
      {error ? <p className="err" role="alert">Something went wrong. Check your connection and try again.</p> : null}
      {foot}
    </div>
  </>
);
