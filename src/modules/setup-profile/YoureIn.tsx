import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useMyDancerSummary } from '@/hooks/useMyDancerSummary';
import { AREA_PATHS } from '@/lib/areaPaths';
import { MY_DANCER_SUMMARY_ROOT } from '@/lib/myPersona';
import { FINISH_PROFILE_PATH } from '@/lib/profileCompletion';
import { danceRoleLabel } from '@/lib/auth-otp-routing';
import { useAuth } from '@/hooks/useAuth';
import { readGoingIntent } from '@/modules/going/goingIntent';
import { CreamPage } from '@/modules/dancer-app/screens/cream/CreamPage';
import { Btn, Face, Who, type Card } from '@/modules/dancer-app/screens/cream/parts';
import { YoureInScreen } from '@/modules/dancer-app/screens/cream/Signup';
import { readYoureInTap, writeYoureInTap } from './questionOrder';
import './setupProfile.css';

/** The saved "I'm going" tap is sent, and forgotten, before "You're in" shows: this tab keeps that there was one. Sign-out clears the prefix. */
const goingKey = (userId: string) => `da-poster-draft:going:${userId}`;
const savedTap = (userId: string): boolean => {
  const tap = readGoingIntent();
  return tap !== null && (tap.userId === null || tap.userId === userId);
};
export const keepGoingTap = (userId: string | undefined): void => {
  if (!userId || !savedTap(userId)) return;
  try { sessionStorage.setItem(goingKey(userId), '1'); } catch { /* storage blocked: the line is left out */ }
};
const forgetGoingTap = (userId: string | undefined): void => {
  try { if (userId) sessionStorage.removeItem(goingKey(userId)); } catch { /* nothing was kept */ }
};
/** Did this person come here from a saved "I'm going" tap? */
export const cameGoing = (userId: string | undefined): boolean => {
  if (!userId) return false;
  try { if (sessionStorage.getItem(goingKey(userId)) === '1') return true; } catch { /* the tap itself, below */ }
  return savedTap(userId);
};

/** While the row is read its two lines stay blank: the screens say "Your name" for an empty one. */
const BLANK = '\u200b';

/** The person's own name badge. A loading or failed read only leaves it plain, never holds the screen. */
export function useMyCard(): { card: Card; onPhotoError: (e: SyntheticEvent) => void } {
  const { data, isPending } = useMyDancerSummary();
  const [failed, setFailed] = useState<string | null>(null);
  const role = data?.danceRole ? danceRoleLabel(data.danceRole) : null;
  const photo = data?.avatarUrl && data.avatarUrl !== failed ? data.avatarUrl : undefined;
  return {
    card: isPending && !data ? { name: BLANK, line: BLANK } : { name: data?.firstName ?? '', line: [role, data?.cityName].filter(Boolean).join(' \u00b7 '), photo },
    onPhotoError: (e) => { if (e.target instanceof HTMLImageElement) setFailed(data?.avatarUrl ?? null); },
  };
}

type ViewProps = {
  /** The words of the way out: "Go to Home", "Back to the event", "Next: join the team"... */
  leaveLabel: string;
  onLeave: () => void;
  /** Questions that can be skipped are left: opens them. */
  onAdd?: () => void;
  onOrganiser?: () => void;
  /** Came from "I'm going": say the night will be marked. */
  going?: boolean;
};

const CONFETTI = ['#e23a24', '#151311', '#f2a900', '#2a7de1'];

/** "You're in". Every button works once. */
export function YoureInView({ leaveLabel, onLeave, onAdd, onOrganiser, going }: ViewProps) {
  const queryClient = useQueryClient();
  const userId = useAuth().user?.id;
  // The last save happened a moment ago: ask again rather than show the cached row.
  useEffect(() => {
    void queryClient.invalidateQueries({ queryKey: [MY_DANCER_SUMMARY_ROOT] });
  }, [queryClient]);
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const { card, onPhotoError } = useMyCard();
  const [tapped, setTapped] = useState(false);
  const gone = useRef(false);
  const once = (go: () => void) => () => {
    if (gone.current) return;
    gone.current = true;
    setTapped(true);
    forgetGoingTap(userId);
    go();
  };
  const event = leaveLabel === 'Back to the event';
  return (
    <CreamPage testId="youre-in" locked={tapped}>
      <div style={{ display: 'contents' }} onErrorCapture={onPhotoError}>
        {onAdd && onOrganiser && (event || leaveLabel === 'Go to Home') ? (
          <YoureInScreen card={card} fromEvent={event} going={going} onMore={once(onAdd)} onLeave={once(onLeave)} onOrganiser={once(onOrganiser)} />
        ) : (
          // Not drawn: nothing left to add, or a way out the drawn words would name wrongly. The same badge, the real way out.
          <>
            <div className="in">
              <div className="confetti" aria-hidden="true">
                {Array.from({ length: 60 }, (_, n) => <i key={n} style={{ left: `${(n * 37) % 100}%`, background: CONFETTI[n % 4], animationDuration: `${1.6 + (n % 7) * 0.22}s`, animationDelay: `${(n % 11) * 0.09}s` }} />)}
              </div>
              <div className="strap" /><div className="clip" />
              <div className="badge"><Face card={card} /><Who card={card} /><span className="tag">Your dancer profile</span></div>
              <h1>You&rsquo;re in! &#127881;</h1>
              <p className="sub">Welcome to the Bachata Community.{going ? ' You will be marked as going.' : ''}</p>
            </div>
            <div className="foot">
              <Btn cls="red go" onClick={once(onAdd ?? onLeave)}>{onAdd ? 'Add more' : leaveLabel}</Btn>
              {onAdd && <p className="reason">Add more is optional. Skip any time.</p>}
              {onAdd && <button type="button" className="link quiet" onClick={once(onLeave)}>Not now, carry on</button>}
              {onOrganiser && <button type="button" className="link" onClick={once(onOrganiser)}>Do you teach, DJ or run events?</button>}
            </div>
          </>
        )}
      </div>
    </CreamPage>
  );
}

export interface YoureInProps {
  /** Clears the marker and goes back to where the person came from (one call). */
  onCarryOn: () => void;
  /** The button's words when the person came from somewhere with a name ("Back to the event"). */
  carryOnLabel?: string;
  /** Short join: opens Your areas. Left out = no line. */
  onMore?: () => void;
}

/**
 * The end of the set-up, once every question is over. With questions that can be skipped, the person has already been on
 * "You're in" before them (MoreQuestionsFlow): then this only carries out what they pressed there.
 */
export function YoureIn({ onCarryOn, carryOnLabel = 'Carry on', onMore }: YoureInProps) {
  const userId = useAuth().user?.id;
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [tap] = useState(() => readYoureInTap(userId));
  const [going] = useState(() => carryOnLabel === 'Back to the event' && cameGoing(userId));
  const acted = useRef(false);
  useEffect(() => {
    if (!tap || acted.current) return;
    acted.current = true;
    writeYoureInTap(userId, null);
    if (tap === 'organiser' && onMore) { onMore(); return; }
    onCarryOn();
    // /finish-profile has no such link of its own. On /app/welcome a person who already said so goes on to their own set-up.
    if (tap === 'organiser' && pathname === FINISH_PROFILE_PATH) navigate(AREA_PATHS.areas, { replace: true });
  }, [tap, userId, onMore, onCarryOn, navigate, pathname]);
  if (tap) return <CreamPage><p className="wait" role="status">Loading&hellip;</p></CreamPage>;
  return <YoureInView going={going} leaveLabel={carryOnLabel} onLeave={onCarryOn} onOrganiser={onMore} />;
}
