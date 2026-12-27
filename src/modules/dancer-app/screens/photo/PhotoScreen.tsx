import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { showShellToast } from '../../shell/shellToast';

import { APP_WELCOME_PATH } from '@/lib/accountRouting';
import { flags } from '@/lib/featureFlags';
import { signUploadMessage } from '@/lib/uploadToR2';
import { buildSignInHref } from '@/lib/authRouting';
import { validateImageFile } from '@/lib/upload-validation';
import { useAuth } from '@/hooks/useAuth';
import { requiredDone } from '../../shell/focusChrome';
import { DancerApiError } from '../../api/errors';
import { backPathFor, photoScreenDeps, returnPathFor } from './photoScreenDeps';
import { PhotoFlowError, replacePhoto } from './photoFlow';
import { photoUploadFailureMessage } from './uploadFailure';
import type { MyDancerEdit } from '../../api/types';
import { useMyDancerEdit, usePutMyDancerEdit } from '../../api/useMyDancerEdit';
import { Card, GhostButton } from '@/modules/organiser/ui';
import { FaceSendError, FaceUploader, type FaceStage } from '@/components/profile/FaceUploader';
import { countPhoto } from './photoCount';
import { GIG_POSTER_ENABLED } from '../../shell/gigPosterFlag';
import { LINK_GHOST, LINK_PRIMARY, ScreenTitle, StickyActions } from '../blocks';
import './posterPhoto.css';
import '../onboarding/posterFonts.css'; // 'Bricolage Poster' face for the outline buttons' weight 600

/**
 * The dancer app's photo screen. face-photo3: the photo part is the shared uploader
 * (components/profile/FaceUploader). This file owns only the page around it: the title, the
 * profile and sign-out status card, the buttons' bar pinned to the bottom with the way back,
 * and where the accepted photo goes (replacePhoto: upload, save, then leave).
 */
const NOTE = 'm-0 text-[14px] leading-[1.4]';
/** Signing out on this phone failed, so /auth would only send the person back here: stay, and keep the button. */
const SIGN_OUT_FAILED = 'That did not work. Check your connection and press Sign in again.';
const PROFILE_OFF = 'Use this photo is off until your profile has loaded. Press Try again above.';
const sessionEnded = (cause: unknown): boolean =>
  (cause instanceof DancerApiError && cause.code === 'not_signed_in') || (cause instanceof Error && cause.message === signUploadMessage(401));
/** The app's own pill buttons (var(--btn) / var(--card2), 52px); the poster look restyles them in posterPhoto.css. */
const SKIN = { primary: { className: `${LINK_PRIMARY} border-0` }, second: { className: `${LINK_GHOST} border-0` } };
/** Sign-up (step 8 of 9): the poster's own red pill and outline button (posterPhoto.css), full width. */
const WIDE = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', padding: '0 16px', fontFamily: 'inherit', cursor: 'pointer' } as const;
const SIGNUP_SKIN = { primary: { className: 'photo-signup-go', style: WIDE }, second: { className: 'photo-signup-o', style: WIDE } };
/** The page fills the screen, so the pinned buttons sit at the bottom edge on every step. */
const SIGNUP_PAGE = { display: 'flex', flexDirection: 'column', minHeight: 'calc(100dvh - 28px)', paddingBottom: 0 } as const;
/** While sign-up is unfinished the tabs are hidden but the buttons still pin above their place: room to scroll the card clear of them. */
const NO_TABS_PAGE = { paddingBottom: 80 } as const;
const SIGNUP_LEAD = 'A photo is required. Partners and organisers need to know who you are.';
const SIGNUP_WHY = 'Add a photo to continue.';

/** One accepted photo on its way: what already landed (also after a time limit) is never sent again by "Try again". */
type Attempt = { blob: Blob; current: MyDancerEdit; url: string | null; profile: MyDancerEdit | null };

const PhotoScreen = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // The shared cache write: it also fires profile_strength_70 when this photo takes the person across 70 (review S5).
  const putProfile = usePutMyDancerEdit();
  const profileQuery = useMyDancerEdit();
  const current = profileQuery.data;
  const returnTo = returnPathFor(params.get('return'));
  // Audit L11: reached with ?return= (setup, Edit) the shell's tabs may be hidden (sign-up focus mode),
  // so the screen carries its own way back. Without it, the tabs are the way back.
  const hasReturn = params.get('return') !== null || params.get('back') !== null;
  const backTo = backPathFor(params.get('back'), params.get('return'), !requiredDone(current));
  const backLabel = backTo.split('?')[0] === APP_WELCOME_PATH ? 'Back to setup' : 'Back';
  // The sign-up walk (return starts with /app/welcome) cannot go on without a photo.
  const signup = returnTo.startsWith(APP_WELCOME_PATH);
  // flags.dancerSignupPoster: the sign-up walk also gets the poster look (step counter, big title, pinned red button).
  const poster = signup && flags.dancerSignupPoster;

  useEffect(() => countPhoto('photo_reached', 'ok'), []);
  const [stage, setStage] = useState<FaceStage>('idle');
  const lastStage = useRef<FaceStage>('idle');
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    if (stage === 'refused' || stage === 'tomorrow') countPhoto('photo_refused', 'refused');
    // Opening a picked photo went straight back to the start: it would not open.
    if (stage === 'idle' && lastStage.current === 'checking') countPhoto('photo_refused', 'wrong');
    // The save failed: on a small phone the pinned buttons can cover the reason, so it is brought up under the header.
    const reason = stage === 'preview' && lastStage.current === 'saving' ? section.current?.querySelector<HTMLElement>('[data-testid="face-failure"]') : null;
    if (reason) {
      reason.style.scrollMarginTop = '72px';
      reason.scrollIntoView?.({ block: 'start' });
    }
    lastStage.current = stage;
  }, [stage]);
  const { user, signOut } = useAuth();
  /** Who picked the photo: it is saved to nobody else, whoever is signed in by then. */
  const owner = useRef<string | null>(null);
  // Capture: the uploader empties its file input in its own handler.
  const onPicked = (e: FormEvent) => {
    const file = e.target instanceof HTMLInputElement && e.target.type === 'file' ? e.target.files?.[0] : undefined;
    if (!file) return;
    owner.current = user?.id ?? null;
    countPhoto('photo_picked', 'ok');
    if (!validateImageFile(file).ok) countPhoto('photo_refused', 'wrong');
  };
  const { pathname, search } = useLocation();
  const [signOutFailed, setSignOutFailed] = useState(false);
  // Sign out here first: while this browser still holds the dead session, /auth sends the person straight back.
  const signInAgain = async () => {
    setSignOutFailed(false);
    const outcome = await signOut().catch(() => 'failed' as const);
    if (outcome === 'failed') {
      setSignOutFailed(true);
      return;
    }
    navigate(buildSignInHref(`${pathname}${search}`), { replace: true });
  };
  // A photo already uploaded is not uploaded twice when only the save is tried again.
  const attempt = useRef<Attempt | null>(null);
  // A save that ends after the screen has gone must not redirect a second time.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  /** Upload + save, then leave. A failure is thrown to the uploader, which keeps the photo for "Try again". */
  const send = async (photo: Blob) => {
    if (!current) throw new FaceSendError('save');
    if (attempt.current?.blob !== photo) attempt.current = { blob: photo, current, url: null, profile: null };
    const mine = attempt.current;
    try {
      const { profile } = await replacePhoto({
        blob: photo, current: mine.current, owner: owner.current, uploadedUrl: mine.url, savedProfile: mine.profile,
        onLate: (landed) => {
          if (landed.url) mine.url = landed.url;
          if (!landed.profile) return;
          mine.profile = landed.profile;
          putProfile(landed.profile); // it is saved, so the app shows it; the person stays where they are
        },
      }, photoScreenDeps.flow);
      countPhoto('photo_saved', 'ok');
      putProfile(profile);
      showShellToast('Saved');
      if (alive.current) navigate(returnTo, { replace: true }); // left during Saving (tab, hardware Back): stay where they went
    } catch (err) {
      countPhoto('photo_saved', 'error');
      const stageFailed = err instanceof PhotoFlowError ? err.stage : 'upload';
      if (err instanceof PhotoFlowError && err.uploadedUrl) mine.url = err.uploadedUrl;
      const cause = err instanceof PhotoFlowError ? err.cause : err;
      if (sessionEnded(cause)) throw new FaceSendError('signed-out');
      if (stageFailed === 'save') throw new FaceSendError('save', cause instanceof DancerApiError && cause.code !== 'unknown' ? cause.message : '');
      throw new FaceSendError('upload', photoUploadFailureMessage(cause)); // audit M22: never a raw server message
    }
  };

  const working = stage === 'checking' || stage === 'saving';
  const backLink = hasReturn && !working && stage !== 'zoom' ? (
    <Link to={backTo} replace className={LINK_GHOST} data-testid="photo-back">
      {backLabel}
    </Link>
  ) : null;
  // The buttons' bar sits OUTSIDE the Card: Card is overflow-hidden, which would stop it sticking.
  const frame = (content: ReactNode, actions: ReactNode) => (
    <div data-testid="photo-pick" className="grid gap-[12px]">
      <Card variant="padded" className="photo-poster-card p-[14px] [&>*:first-child]:mt-0">
        {content}
      </Card>
      {(actions || backLink) && (
        <StickyActions testId="photo-actions">
          {actions}
          {backLink}
        </StickyActions>
      )}
    </div>
  );

  // Sign-up look: no card, the step's buttons pinned to the bottom edge (no tabs on the sign-up walk), and under
  // them the reason the walk cannot go on yet. One main button per step, always on screen.
  const atStart = stage === 'idle' || stage === 'refused' || stage === 'tomorrow';
  const signupFrame = (content: ReactNode, actions: ReactNode) => (
    <div data-testid="photo-signup-body" style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: '1 1 auto', minWidth: 0 }}>
      {content}
      {actions && (
        <div className="photo-signup-foot" data-testid="photo-actions" style={{ gap: 10, marginTop: 'auto' }}>
          {actions}
          {(stage === 'idle' || stage === 'refused') && !current?.avatar_url && <p className="photo-signup-why m-0" data-testid="photo-signup-why">{SIGNUP_WHY}</p>}
        </div>
      )}
    </div>
  );

  const hasStatus = profileQuery.isError || profileQuery.isLoading || signOutFailed;
  return (
    <section ref={section} data-testid="dancer-screen-photo" onChangeCapture={onPicked} aria-labelledby="photo-title" className={poster ? 'photo-poster grid gap-[12px] photo-signup' : 'photo-poster grid gap-[12px]'} style={poster ? SIGNUP_PAGE : requiredDone(current) ? undefined : NO_TABS_PAGE}>
      {poster && atStart && (
        <div className="photo-signup-top">
          <Link to={backTo} replace className="photo-signup-back" aria-label="Back" data-testid="photo-back">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
          </Link>
          <span className="photo-signup-n" aria-label="Step 8 of 9">8 of 9</span>
        </div>
      )}
      <ScreenTitle id="photo-title">{poster ? (stage === 'idle' ? 'Show us your face' : 'Your photo') : 'Add your photo'}</ScreenTitle>
      {poster && stage === 'idle' && <p className="photo-signup-lead">{SIGNUP_LEAD}</p>}

      {hasStatus && (
        <Card variant="padded" className="photo-poster-card p-[14px] [&>*:first-child]:mt-0">
          {profileQuery.isError && (
            <div role="alert" className={NOTE}>
              <p className="m-0 text-[var(--danger)]">We could not load your profile, so we cannot save a photo yet. Check your connection and try again.</p>
              <GhostButton className="mt-[8px]" onClick={() => void profileQuery.refetch()}>
                Try again
              </GhostButton>
            </div>
          )}
          {profileQuery.isLoading && <p className={`${NOTE} text-[var(--mut)]`}>Loading&hellip;</p>}
          {signOutFailed && <p role="alert" data-testid="photo-sign-out-failed" className={`${NOTE} text-[var(--danger)]`}>{SIGN_OUT_FAILED}</p>}
        </Card>
      )}

      <FaceUploader
        value={current?.avatar_url || null}
        send={send}
        tone={GIG_POSTER_ENABLED ? 'light' : 'dark'}
        required={signup}
        onStage={setStage}
        onSignIn={() => void signInAgain()}
        useOff={current ? null : PROFILE_OFF}
        skin={poster ? SIGNUP_SKIN : SKIN}
        frame={poster ? signupFrame : frame}
      />
    </section>
  );
};

export default PhotoScreen;
