import { useEffect, type ReactNode } from 'react';
import { NeonPhoto } from './NeonPhoto';
import './neon.css';

export interface NeonFrameProps {
  /** Zero-based index of the current step (segments 0..pos are lit). */
  pos: number;
  /** Number of segments in the bar. */
  total: number;
  onBack?: () => void;
  /** Body top offset in px: 300 default, 215 for years. */
  top?: number;
  /** Body bottom offset in px (default 30). Years ladder raises it so Continue clears the app header. */
  bottom?: number;
  children: ReactNode;
}

export function NeonFrame({ pos, total, onBack, top = 300, bottom, children }: NeonFrameProps) {
  // The page scrolls on short screens, so each new step starts at its top.
  useEffect(() => { window.scrollTo(0, 0); }, [pos]);
  return (
    <div className="neon" data-testid="neon-frame">
      <NeonPhoto />
      <div className="neon-seg" data-testid="onboarding-progress">
        {Array.from({ length: total }, (_, k) => (
          <i key={k} data-testid="onboarding-seg" className={k <= pos ? 'on' : undefined} />
        ))}
      </div>
      {pos > 0 && onBack ? (
        <button type="button" className="neon-back" data-testid="onboarding-back" onClick={onBack}>
          &lsaquo; Back
        </button>
      ) : null}
      <div className="neon-body" style={bottom === undefined ? { marginTop: top } : { marginTop: top, marginBottom: bottom }}>
        {children}
      </div>
    </div>
  );
}
