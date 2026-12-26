import { FaceWall } from './FaceWall';

type Props = { firstName: string; left: string[]; wall: { src: string; alt: string }; onStep: () => void; onNotNow: () => void };

/** First screen after the email button or a later sign-in with an unfinished profile. */
export const WelcomeBack = ({ firstName, left, wall, onStep, onNotNow }: Props) => (
  <div className="bb" data-testid="welcome-back">
    <FaceWall {...wall} />
    <div className="bb-pad">
      <h1>Welcome back{firstName ? <>,<br />{firstName}</> : null}</h1>
      <p>Your space is still here. {left.length === 1 && left[0] === 'your photo' ? 'Only your photo is left.' : <>About 2 minutes. Left: {left.join(', ')}.</>}</p>
      <button type="button" className="bb-go" data-testid="welcome-step" onClick={onStep}>Step in</button>
      <button type="button" className="bb-not" data-testid="welcome-not-now" onClick={onNotNow}>Not now</button>
    </div>
  </div>
);
