import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { showShellToast } from '../../shell/shellToast';

import { APP_WELCOME_PATH } from '@/lib/accountRouting';
import { sanitizeReturnTo } from '@/lib/authRouting';
import { flags } from '@/lib/featureFlags';
import { useAuth } from '@/hooks/useAuth';
import { markOldPhotoSheetSeen } from '@/components/profile/oldPhotoSheetModel';
import { photoAskKind } from '../../shell/routes';
import { requiredDone } from '../../shell/focusChrome';
import { backPathFor, returnPathFor } from './photoScreenDeps';
import { useFaceSend } from './useFaceSend';
import { useMyDancerEdit } from '../../api/useMyDancerEdit';
import { GhostButton } from '@/modules/organiser/ui';
import { FaceUploader, type FaceStep, type PhotoBackground } from '@/components/profile/FaceUploader';
import { PHOTO_BADGE, PHOTO_WORDS } from '../cream/photoWords';
import { countPhoto } from './photoCount';
import { PhotoAsk } from './PhotoAsk';
import { GIG_POSTER_ENABLED } from '../../shell/gigPosterFlag';
import { ScreenTitle, StickyActions } from '../blocks';
import './posterPhoto.css';
import '../onboarding/posterFonts.css'; // 'Bricolage Poster' face for the outline buttons' weight 600

/**
 * The dancer app's photo screen. face-photo3: the photo part is the shared uploader
 * (components/profile/FaceUploader). This file owns only the page around it, in the cream name-badge
 * look (prototype/dancers-cream, PhotoScreen): the badge, the title, the profile and sign-out status,
 * the way back, the buttons' bar pinned to the bottom, and where the person goes once the photo is saved (useFaceSend does the upload and the save).
 */
const NOTE = 'm-0 text-[14px] leading-[1.4]';
/** Signing out on this phone failed, so /auth would only send the person back here: stay, and keep the button. */
const SIGN_OUT_FAILED = 'That did not work. Check your connection and press Sign in again.';
const PROFILE_OFF = 'Use this photo is off until your profile has loaded. Press Try again above.';
/** The sizes here hold with the poster look off too; everything else of the look is posterPhoto.css. */
const SKIN = { primary: { className: 'min-h-[48px] photo-btn photo-btn-red' }, second: { className: 'min-h-[48px] photo-btn photo-btn-line' } };
/** The page fills the screen, so the pinned buttons sit at the bottom edge on every step. */
const SIGNUP_PAGE = { minHeight: 'calc(100dvh - 28px)' } as const;
/** While sign-up is unfinished the tabs are hidden but the buttons still pin above their place: room to scroll the page clear of them. */
const NO_TABS_PAGE = { paddingBottom: 80 } as const;
const WHY = 'Add a photo to continue.';
const Ghost = () => (
  <svg viewBox="0 0 100 120" width="78" height="108" fill="none" stroke="#a39a8c" strokeWidth="3" strokeDasharray="6 5" aria-hidden="true">
    <path d="M8 120c0-24 19-36 42-36s42 12 42 36" /><ellipse cx="50" cy="48" rx="20" ry="25" />
  </svg>
);

/** The photo step inside the sign-in ask: where "Carry on" goes, the ask's own screen, and "try tomorrow". */
type Asked = { required: boolean; carryOn: string; toAsk: () => void; toTomorrow: () => void };

/** ?ask= (flags.signinPhotoAsk): the drawn ask first, then the photo step (step=photo). In the address, so a reload stays put. */
const PhotoScreen = () => {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const kind = flags.signinPhotoAsk ? photoAskKind(pathname, search) : null;
  const userId = user?.id;
  // One photo ask in a visit: the old-photo sheet stays away after this one.
  useEffect(() => { if (kind && userId) markOldPhotoSheetSeen(userId); }, [kind, userId]);
  if (!kind) return <PhotoStep />;
  const params = new URLSearchParams(search);
  const step = params.get('step');
  const carryOn = sanitizeReturnTo(params.get('back'), { exclude: '/app/me/photo' }) ?? '/';
  const open = (next: 'photo' | 'tomorrow' | null) => {
    if (next) params.set('step', next);
    else params.delete('step');
    navigate(`${pathname}?${params}`, { replace: true });
  };
  if (step === 'photo') return <PhotoStep asked={{ required: kind === 'add', carryOn, toAsk: () => open(null), toTomorrow: () => open('tomorrow') }} />;
  return <PhotoAsk kind={kind} tomorrow={step === 'tomorrow'} carryOn={carryOn} onUpload={() => open('photo')} />;
};

const PhotoStep = ({ asked }: { asked?: Asked }) => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const profileQuery = useMyDancerEdit();
  const current = profileQuery.data;
  const returnTo = returnPathFor(params.get('return'));
  // Audit L11: reached with ?return= (setup, Edit) the shell's tabs may be hidden (sign-up focus mode),
  // so the screen carries its own way back. Without it, the tabs are the way back.
  const hasReturn = params.get('return') !== null || params.get('back') !== null;
  const backTo = backPathFor(params.get('back'), params.get('return'), !requiredDone(current));
  // The sign-up walk (return starts with /app/welcome) cannot go on without a photo.
  const signup = !asked && returnTo.startsWith(APP_WELCOME_PATH);
  // No tabs on the page: the buttons pin to its bottom edge.
  const noTabs = signup || Boolean(asked);

  useEffect(() => countPhoto('photo_reached', 'ok'), []);
  const { send, stage, setStage, working, signInAgain, signOutFailed, section } = useFaceSend(current, (here) => {
    showShellToast('Saved');
    if (here) navigate(returnTo, { replace: true }); // left during Saving (tab, hardware Back): stay where they went
  });

  // Asked at sign-in: a photo that cannot go through never holds the person, and the day's limit has its own screen.
  const [failed, setFailed] = useState(false);
  const [offline, setOffline] = useState(() => navigator.onLine === false);
  useEffect(() => {
    const read = () => setOffline(navigator.onLine === false);
    window.addEventListener('online', read);
    window.addEventListener('offline', read);
    return () => {
      window.removeEventListener('online', read);
      window.removeEventListener('offline', read);
    };
  }, []);
  const sendAsked = (photo: Blob, background: PhotoBackground) => {
    setFailed(false);
    return send(photo, background).catch((err: unknown) => {
      setFailed(true);
      throw err;
    });
  };
  const limit = Boolean(asked) && stage === 'tomorrow';
  const toTomorrow = asked?.toTomorrow;
  useEffect(() => { if (limit) toTomorrow?.(); }, [limit, toTomorrow]);
  const stuck = Boolean(asked) && !working && (offline || failed || profileQuery.isError);

  const hasStatus = profileQuery.isError || profileQuery.isLoading || signOutFailed;
  const status = hasStatus && (
    <div className="photo-note">
      {profileQuery.isError && (
        <div role="alert" className={NOTE}>
          <p className="m-0">We could not load your profile, so we cannot save a photo yet. Check your connection and try again.</p>
          <GhostButton className="mt-[8px]" onClick={() => void profileQuery.refetch()}>
            Try again
          </GhostButton>
        </div>
      )}
      {profileQuery.isLoading && <p className={NOTE}>Loading&hellip;</p>}
      {signOutFailed && <p role="alert" data-testid="photo-sign-out-failed" className={NOTE}>{SIGN_OUT_FAILED}</p>}
    </div>
  );

  // The badge with the photo on it, then the title and its words (the uploader leaves its own out).
  const head = (step: FaceStep, photo: ReactNode) => {
    const [title, sub] = PHOTO_WORDS[step];
    const badge = PHOTO_BADGE.includes(step);
    return (
      <div className={badge ? 'photo-head' : 'photo-head photo-head-plain'}>
        {badge && (
          <>
            <div className="photo-strap" aria-hidden="true" />
            <div className="photo-clip" aria-hidden="true" />
            <div className="photo-poster-card" data-testid="photo-badge">
              <div className={photo ? 'photo-face' : 'photo-face photo-face-empty'} data-testid={photo ? undefined : 'face-empty'}>{photo || <Ghost />}</div>
              <div className="photo-name">{current?.first_name?.trim() || 'Your name'}</div>
              <p className="photo-role">{[current?.dance_role, current?.city_name].filter(Boolean).join(' \u00b7 ') || 'Your dancer card'}</p>
            </div>
          </>
        )}
        {/* While the background is being removed its own line stands here, as drawn. */}
        <ScreenTitle id="photo-title" className={step === 'cutting' ? 'sr-only' : undefined}>{title}</ScreenTitle>
        {sub && <p className="photo-sub" role={step === 'failed' ? 'alert' : undefined}>{sub}</p>}
        {status}
      </div>
    );
  };

  const buttons = (actions: ReactNode) => (
    <>
      {actions}
      {asked && stuck && <button type="button" className="min-h-[48px] photo-btn photo-btn-line" data-testid="photo-carry-on" onClick={() => navigate(asked.carryOn, { replace: true })}>Carry on</button>}
      {!stuck && stage === 'idle' && current && !current.avatar_url && <p className="photo-why m-0" data-testid="photo-signup-why">{WHY}</p>}
    </>
  );
  // No tabs on the sign-up walk: its buttons pin to the bottom edge, everywhere else above the tabs.
  const frame = (content: ReactNode, actions: ReactNode) => (
    <div data-testid={noTabs ? 'photo-signup-body' : 'photo-pick'} className="photo-body">
      {content}
      {actions && (noTabs
        ? <div className="sticky bottom-0 z-[30] grid gap-[8px] bg-[var(--bg)] photo-signup-foot" data-testid="photo-actions">{buttons(actions)}</div>
        : <StickyActions testId="photo-actions">{buttons(actions)}</StickyActions>)}
    </div>
  );

  return (
    <section {...section} data-testid="dancer-screen-photo" aria-labelledby="photo-title" className={noTabs ? 'photo-poster photo-signup' : 'photo-poster'} style={noTabs ? SIGNUP_PAGE : requiredDone(current) ? undefined : NO_TABS_PAGE}>
      {asked && !working && stage !== 'zoom' && (
        <button type="button" className="inline-flex min-h-[44px] items-center photo-back" aria-label="Back" data-testid="photo-back" onClick={asked.toAsk}>&larr; Back</button>
      )}
      {!asked && (signup || hasReturn) && !working && stage !== 'zoom' && (
        <Link to={backTo} replace className="inline-flex min-h-[44px] items-center photo-back" aria-label="Back" data-testid="photo-back">&larr; Back</Link>
      )}
      {signup && <span className="photo-count" aria-label="Step 8 of 9">8 of 9</span>}

      <FaceUploader
        value={current?.avatar_url || null}
        send={asked ? sendAsked : send}
        tone={GIG_POSTER_ENABLED ? 'light' : 'dark'}
        required={signup || asked?.required}
        onStage={setStage}
        onSignIn={() => void signInAgain()}
        useOff={current ? null : PROFILE_OFF}
        skin={SKIN}
        head={head}
        frame={frame}
      />
    </section>
  );
};

export default PhotoScreen;
