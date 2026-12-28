// The small pieces both question journeys use (TeachQuestionsPage, TeacherDancerJourney): words for a fault, the poster frame, "Try again".
import type { FormEventHandler, ReactNode } from 'react';
import { PROFILE_HELP_MESSAGE, dancerMessageUsUrl } from '@/lib/contactLinks';
import { toDancerError } from '@/modules/dancer-app/api/errors';
import { PosterFrame, PosterLoading } from '@/modules/dancer-app/screens/onboarding/PosterFrame';
import { refusalLine } from './words';

export type Entry = { teachPushed?: boolean; finish?: boolean } | null;
/** plain = the answer itself is refused: say what is wrong, no "Try again". */
export type Fault = { text: string; plain: boolean };

const NO_SIGNAL = /failed to fetch|network|load failed|fetch failed|abort/i;
export const faultOf = (e: unknown): Fault => {
  const known = toDancerError(e);
  if (NO_SIGNAL.test(known.raw ?? '')) return { text: refusalLine('offline'), plain: false };
  return { text: known.message, plain: known.field !== null };
};
export const messageUs = (words: string) => window.open(dancerMessageUsUrl(words), '_blank', 'noopener,noreferrer');
export const flip = (all: readonly string[], v: string) => (all.includes(v) ? all.filter((x) => x !== v) : [...all, v]);

export const Poster = ({ n, onBack, onChangeCapture, children }: { n?: number | string; onBack?: () => void; onChangeCapture?: FormEventHandler; children: ReactNode }) => (
  <div className="dancer-app" data-look="poster" onChangeCapture={onChangeCapture}><PosterFrame n={n} onBack={onBack}>{children}</PosterFrame></div>
);
export const Loading = () => <div className="dancer-app" data-look="poster"><PosterLoading /></div>;
export const Quiet = ({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) => (
  <button type="button" className="poster-signup-q" disabled={disabled} onClick={onClick}>{children}</button>
);

export const Problem = ({ fault, busy, again }: { fault: Fault | null; busy: boolean; again: () => void }) => (fault ? (
  <><p className="poster-signup-err" role="alert">{fault.text}</p>{fault.plain ? null : <Quiet onClick={again} disabled={busy}>Try again</Quiet>}</>
) : null);

export const NoAnswer = ({ text, busy, onRetry }: { text: string; busy?: boolean; onRetry: () => void }) => (
  <Poster>
    <h1>One moment</h1>
    <p className="poster-signup-err" role="alert">{text}</p>
    <button type="button" className="poster-signup-go" disabled={busy} onClick={onRetry}>Try again</button>
    <Quiet onClick={() => messageUs(PROFILE_HELP_MESSAGE)}>Message us</Quiet>
  </Poster>
);
