import type { ReactNode } from 'react';
import './posterSignup.css';

/** Number of questions in the sign-up poster flow (flags.dancerSignupPoster). */
const POSTER_TOTAL = 9;

type Props = {
  /** 1-based position; omitted = no counter (a Home bio top-up). Text = shown as it is ("Extra 1 of 3"). */
  n?: number | string;
  /** Back on every step after the first. */
  onBack?: () => void;
  /** Only on a resume at sign-in: leave the questions for now. */
  onNotNow?: () => void;
  children: ReactNode;
};

/** Poster frame for the sign-up questions: counter line, Back, then the step body. Look only; the body is today's card. */
export const PosterFrame = ({ n, onBack, onNotNow, children }: Props) => (
  <div className="poster-signup" data-testid="poster-frame">
    <div className="poster-signup-top">
      {onBack ? (
        <button type="button" className="poster-signup-back" data-testid="onboarding-back" aria-label="Back" onClick={onBack}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
        </button>
      ) : null}
      {n ? (
        <span className="poster-signup-n" data-testid="poster-step" aria-label={typeof n === 'string' ? n.replace(/^(?=\d)/, 'Step ') : `Step ${n} of ${POSTER_TOTAL}`}>
          {typeof n === 'string' ? n : <>{n} of {POSTER_TOTAL}</>}
        </span>
      ) : null}
      {onNotNow ? (
        <button type="button" className="poster-signup-q" data-testid="onboarding-not-now" style={{ marginLeft: 'auto', width: 'auto', minHeight: 44 }} onClick={onNotNow}>
          Not now
        </button>
      ) : null}
    </div>
    <div className="poster-signup-mid">{children}</div>
  </div>
);

/** Loading state (spec case Loading): same frame, heading, one line, three skeleton rows and Continue pinned, off. */
export const PosterLoading = () => (
  <div className="poster-signup" data-testid="onboarding-skeleton" aria-busy="true" aria-label="Loading">
    <div className="poster-signup-top" />
    <div className="poster-signup-mid">
      <h1>One moment</h1>
      <p>Loading&hellip;</p>
      <div className="poster-signup-sk" />
      <div className="poster-signup-sk" />
      <div className="poster-signup-sk" />
      <div className="poster-signup-foot">
        <button type="button" className="poster-signup-go" data-testid="poster-loading-continue" disabled>
          Continue
        </button>
        <div className="poster-signup-why" />
      </div>
    </div>
  </div>
);
