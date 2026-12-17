import { Link, useLocation } from 'react-router-dom';
import { finishProfileHref } from '@/lib/profileCompletion';
import './setupPromptCard.css';

/** "Set up my profile" card for the /app screens when the signed-in person has no dancer profile (P491 W4a). */
const SetupPromptCard = ({ kicker = 'Your profile', title = 'Get your dancer card' }: { kicker?: string; title?: string }) => {
  const loc = useLocation();
  return (
    <div className="spc" data-testid="setup-prompt-card">
      <p className="spc-kick">{kicker}</p>
      <b>{title}</b>
      <Link to={finishProfileHref(`${loc.pathname}${loc.search}`)} className="spc-go" data-testid="setup-prompt-go">
        Set up my profile
      </Link>
    </div>
  );
};

export default SetupPromptCard;
