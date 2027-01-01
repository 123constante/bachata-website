import { useLocation, useNavigate } from 'react-router-dom';
import { photoScreenHref } from '@/lib/authRouting';
import { questionsHref } from '@/modules/setup-profile/questionOrder';
import { DANCER_HOME } from '../../shell/routes';
import PhotoNudgeCard from '../photo/PhotoNudgeCard';
import { POSTER_COPY } from './model';
import type { ThingsLeft } from './useThingsLeft';
import './tickets.css';

/**
 * Sign-up poster box: how many things are left and the next question. Start opens the questions and comes
 * back to this page; no question is asked here. Used by Tickets, My tickets and Home. Only the photo missing: the one
 * "Add your photo" card instead (no "Not now" here); a save lands on Home, Back returns to this page.
 */
export function ProfileBox({ left }: { left: ThingsLeft }) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const here = `${pathname}${search}`;
  if (left.kind === 'photo') return <PhotoNudgeCard to={photoScreenHref(DANCER_HOME, here)} flush />;
  return (
    <div className="dt-join" data-testid="tickets-profile-box">
      <h2 className="dt-join-title">{left.left === 1 ? '1 thing left' : `${left.left} things left`}</h2>
      <p className="dt-join-body">{left.next}</p>
      <button type="button" className="dt-go" onClick={() => navigate(questionsHref(here))} data-testid="tickets-profile-start">{POSTER_COPY.start}</button>
    </div>
  );
}
