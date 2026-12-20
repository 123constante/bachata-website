import { useRef, useState, type MouseEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { finishProfileHref } from '@/lib/profileCompletion';
import { OFFLINE_LINE, openFinishProfile } from '@/lib/finishProfileChunk';
import './setupPromptCard.css';

/** "Set up my profile" card for the /app screens when the signed-in person has no dancer profile (P491 W4a). */
const SetupPromptCard = ({ kicker = 'Your profile', title = 'Get your dancer card' }: { kicker?: string; title?: string }) => {
  const loc = useLocation();
  const navigate = useNavigate();
  const [offline, setOffline] = useState(false);
  const opening = useRef(false);
  const href = finishProfileHref(`${loc.pathname}${loc.search}`);
  // Load the Finish screen first: offline, stay on this card with a Try again instead of a blank page (P513).
  const onGo = async (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (opening.current) return;
    opening.current = true;
    setOffline(false);
    const opened = await openFinishProfile(navigate, href);
    opening.current = false;
    if (!opened) setOffline(true);
  };
  return (
    <div className="spc" data-testid="setup-prompt-card">
      <p className="spc-kick">{kicker}</p>
      <b>{title}</b>
      <Link to={href} onClick={onGo} className="spc-go" data-testid="setup-prompt-go">
        {offline ? 'Try again' : 'Set up my profile'}
      </Link>
      {offline && <p role="alert" data-testid="setup-prompt-offline">{OFFLINE_LINE}</p>}
    </div>
  );
};

export default SetupPromptCard;
