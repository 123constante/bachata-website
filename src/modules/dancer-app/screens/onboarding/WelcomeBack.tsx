import '@/pages/bringBack.css';

/** The same one picture the email carries. A picture that does not load leaves a cream block. */
const FaceWall = () => (
  <div className="bb-wall">
    <img src="/reminder-wall.jpg" width={972} height={728} loading="eager" alt="Teachers and DJs from our calendar, and one empty square: you?" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
  </div>
);

type Props = { firstName: string; /** Empty = the list could not be read. */ left: string[]; onStep: () => void; onNotNow: () => void };

/** First screen after the reminder email's button, with an unfinished profile. */
export const WelcomeBack = ({ firstName, left, onStep, onNotNow }: Props) => (
  <div className="bb bb-app" data-testid="welcome-back">
    <FaceWall />
    <div className="bb-pad">
      <h1>Welcome back{firstName ? <>,<br />{firstName}</> : null}</h1>
      <p>Your space is still here. {left.length === 1 && left[0] === 'your photo' ? 'Only your photo is left.' : left.length === 0 ? 'A few questions are left.' : <>About 2 minutes. Left: {left.join(', ')}.</>}</p>
      <button type="button" className="bb-go" data-testid="welcome-step" onClick={onStep}>Step in</button>
      <button type="button" className="bb-not" data-testid="welcome-not-now" onClick={onNotNow}>Not now</button>
    </div>
  </div>
);
