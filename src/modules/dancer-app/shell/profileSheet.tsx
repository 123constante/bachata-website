import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { ORGANISER_AREA_HOME_PATH, appWelcomeHref } from '@/lib/accountRouting';
import { AREA_PATHS } from '@/lib/areaPaths';
import { photoScreenHref } from '@/lib/authRouting';
import { ROLE_CHIPS, ROLE_SOON, roleTarget, type RoleId } from '../screens/tickets/roleChips';
import { BUYER_ONBOARDING_ENABLED } from '@/lib/buyerOnboardingFlag';
import type { BuyerRole, MyDancerEdit } from '../api/types';
import { RoleStep } from './roleStep';
import { DANCER_HOME, DANCER_TICKETS, DANCER_WELCOME } from './routes';
import { PHOTO_PATH } from '../api/nextStep';
import PhotoNudgeCard from '../screens/photo/PhotoNudgeCard';
import { photoNudgeDue } from '../screens/photo/photoNudge';

/**
 * Option A's ONE "What are you?" sheet. The shell owns it so the amber bar's Start, every
 * locked tab and the blurred preview open the same sheet. Each chip is a link into an
 * EXISTING flow (dancer onboarding, the organiser claim, the teacher / DJ areas); a role with
 * no flow today says "coming soon". Nothing is sent from here.
 */
/**
 * `person`: buyer onboarding B only (flag ON, not view-only), else always null.
 * `photoOnly`: the photo is the one required answer still missing, so the sheet asks for the photo, not "What are you?".
 * `openTab`: a locked tab was tapped; once the photo is saved the dancer lands on that tab. `open` lands on Home.
 */
export type ProfileSheetApi = { incomplete: boolean; viewOnly: boolean; person: MyDancerEdit | null; photoOnly: boolean; open: () => void; openTab: (path: string) => void };

const ProfileSheetContext = createContext<ProfileSheetApi>({ incomplete: false, viewOnly: false, person: null, photoOnly: false, open: () => {}, openTab: () => {} });

export const useProfileSheet = (): ProfileSheetApi => useContext(ProfileSheetContext);

/** Where a "Finish my profile" link on an /app screen goes: the photo screen and back here when only the photo is missing, else the questions. */
export const useFinishHref = (): string => {
  const { photoOnly } = useProfileSheet();
  const { pathname, search } = useLocation();
  return photoOnly ? photoScreenHref(`${pathname}${search}`) : DANCER_WELCOME;
};

/**
 * `person` = the shell's own my_dancer_edit_v1 read (null while none). Buyer onboarding B (flag
 * ON): with a person to save to, the sheet opens on the "What are you?" multi-pick (RoleStep);
 * Save or Skip then shows the links below, narrowed to what was picked. Flag OFF = as before.
 */
export function ProfileSheetProvider({ incomplete, viewOnly, person = null, children }: { incomplete: boolean; viewOnly: boolean; person?: MyDancerEdit | null; children: ReactNode }) {
  // null = closed. Else the screen the dancer lands on once the photo is saved (only the photo sheet uses it).
  const [after, setAfter] = useState<string | null>(null);
  const { pathname, search } = useLocation();
  const own = BUYER_ONBOARDING_ENABLED && !viewOnly ? person : null;
  const photoOnly = !viewOnly && person !== null && photoNudgeDue(person);
  const close = () => setAfter(null);
  // Back on the photo screen returns to the screen the sheet opened on, never to the locked tab.
  const from = pathname === PHOTO_PATH ? DANCER_HOME : `${pathname}${search}`;
  return (
    <ProfileSheetContext.Provider value={{ incomplete, viewOnly, person: own, photoOnly, open: () => setAfter(DANCER_HOME), openTab: setAfter }}>
      {children}
      {after !== null && (photoOnly
        ? <PhotoSheet to={photoScreenHref(after, from)} onClose={close} />
        : <ProfileSheet viewOnly={viewOnly} person={own} onClose={close} />)}
    </ProfileSheetContext.Provider>
  );
}

const TARGETS = {
  welcomeHref: appWelcomeHref(DANCER_TICKETS),
  organiserHref: ORGANISER_AREA_HOME_PATH,
  teacherHref: AREA_PATHS.teacher,
  djHref: AREA_PATHS.dj,
};

/** Escape closes the open sheet. */
const useEscape = (onClose: () => void): void => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
};

/** Only the photo missing: the sheet is the one "Add your photo" card. "Not now", Escape or a tap outside only closes it. */
function PhotoSheet({ to, onClose }: { to: string; onClose: () => void }) {
  useEscape(onClose);
  return (
    <div className="dt-sheet-scrim" onClick={onClose} data-testid="profile-sheet-scrim">
      <div className="dt-sheet pn-sheet" role="dialog" aria-modal="true" aria-label="Add your photo" onClick={(e) => e.stopPropagation()} data-testid="photo-sheet">
        <PhotoNudgeCard to={to} onGo={onClose} onNotNow={onClose} flush />
      </div>
    </div>
  );
}

function ProfileSheet({ viewOnly, person, onClose }: { viewOnly: boolean; person: MyDancerEdit | null; onClose: () => void }) {
  const [soon, setSoon] = useState<RoleId | null>(null);
  // null = the role step is showing (only with a person); an array = done, narrow the links to it.
  const [picked, setPicked] = useState<BuyerRole[] | null>(person ? null : []);
  const chips = picked && picked.length > 0 ? ROLE_CHIPS.filter((c) => (picked as RoleId[]).includes(c.id)) : ROLE_CHIPS;
  useEscape(onClose);
  const soonLabel = soon ? ROLE_CHIPS.find((c) => c.id === soon)?.label : null;
  return (
    <div className="dt-sheet-scrim" onClick={onClose} data-testid="profile-sheet-scrim">
      <div
        className="dt-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dt-sheet-title"
        onClick={(e) => e.stopPropagation()}
        data-testid="profile-sheet"
      >
        <div className="dt-sheet-head">
          <h2 id="dt-sheet-title" className="dt-sheet-title">What are you?</h2>
          <button type="button" className="dt-icon-btn" onClick={onClose} aria-label="Close" data-testid="profile-sheet-close">
            <X aria-hidden="true" style={{ width: 18, height: 18 }} />
          </button>
        </div>
        {person && picked === null ? (
          <RoleStep person={person} onDone={setPicked} />
        ) : (
          <>
          <p className="dt-sheet-sub">{person ? 'Next, finish your profile:' : 'Pick one to finish your profile. You can add more later.'}</p>
          <div className="dt-chips">
            {chips.map((c) => {
              const to = roleTarget(c.id, { viewOnly, ...TARGETS });
              return to ? (
                <Link key={c.id} to={to} className="dt-chip" onClick={onClose} data-testid={`profile-chip-${c.id}`}>
                  {c.label}
                </Link>
              ) : (
                <button
                  key={c.id}
                  type="button"
                  className="dt-chip"
                  aria-pressed={soon === c.id}
                  onClick={() => setSoon(c.id)}
                  data-testid={`profile-chip-${c.id}`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
          {soonLabel && (
            <p className="dt-sheet-soon" role="status" data-testid="profile-sheet-soon">
              {soonLabel} {ROLE_SOON}
            </p>
          )}
          </>
        )}
      </div>
    </div>
  );
}
