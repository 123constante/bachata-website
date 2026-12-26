import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ChangeEvent, ReactNode, KeyboardEvent, PointerEvent, WheelEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { showShellToast } from '../../shell/shellToast';

import { validateImageFile } from '@/lib/upload-validation';
import { APP_WELCOME_PATH } from '@/lib/accountRouting';
import { photoUploadFailureMessage } from './uploadFailure';
import { signUploadMessage } from '@/lib/uploadToR2';
import { buildSignInHref } from '@/lib/authRouting';
import { useAuth } from '@/hooks/useAuth';
import { requiredDone } from '../../shell/focusChrome';
import { DancerApiError } from '../../api/errors';
import {
  OUTPUT_QUALITY,
  OUTPUT_SIZE,
  clampView,
  cropRect,
  initialView,
  panView,
  renderCrop,
  zoomView,
  MAX_ZOOM,
  type View,
} from './cropModel';
import { DecodeError, type DecodedPhoto } from './decodeImage';
import { backPathFor, photoScreenDeps, returnPathFor } from './photoScreenDeps';
import { PhotoFlowError, replacePhoto } from './photoFlow';
import { useMyDancerEdit, usePutMyDancerEdit } from '../../api/useMyDancerEdit';
import { Card, GhostButton, PrimaryButton } from '@/modules/organiser/ui';
import { flags } from '@/lib/featureFlags';
import { FaceChecking, FaceExamples, FaceRefusal, FaceRule, frameWords } from '@/components/profile/FacePhotoParts';
import { ZoomConfirm } from '@/components/profile/ZoomConfirm';
import { countPhoto } from './photoCount';
import { useFaceCheck } from './useFaceCheck';
import { GIG_POSTER_ENABLED } from '../../shell/gigPosterFlag';
import { LINK_GHOST, LINK_PRIMARY, ScreenTitle, StickyActions } from '../blocks';
import './posterPhoto.css';
import '../onboarding/posterFonts.css'; // 'Bricolage Poster' face for the outline buttons' weight 600

const BOX = 300; // CSS px of the square crop box
const SIGNUP_BOX = 194; // sign-up poster look: spec Crop-photo circle
const NUDGE = 12; // box px per arrow key press

type Phase = 'pick' | 'crop' | 'preview' | 'saving' | 'zoom';

const NOTE = 'mx-0 mb-0 mt-[8px] text-[14px] leading-[1.4]';
const NOTE_MUTED = `${NOTE} text-[var(--mut)]`;
const NOTE_DANGER = `${NOTE} text-[var(--danger)]`;

const toBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not prepare the photo'))), 'image/jpeg', OUTPUT_QUALITY),
  );

/**
 * Review N5: the crop well and the guide line, from the --da-* tokens (no hex here). The well stays near-black so the
 * photo's edges read against it; the guide is white over any photo.
 */
const PHOTO_WELL = 'var(--da-photo-well)';
/** Spec = the light poster card. The older dark look gets the dark tone, or the red is unreadable. */
const FACE_TONE_BASE = GIG_POSTER_ENABLED ? 'light' : 'dark';

/**
 * flags.facePhoto2 on the dark look (walk 390x844 against specs 1-6, brief face-photo2-s4): the spec card and its
 * white / outline buttons, not the app card and the orange pill. The poster look keeps posterPhoto.css.
 */
const SPEC_CARD: CSSProperties = {
  display: 'flex', flexDirection: 'column', gap: 14, padding: '20px 16px', borderRadius: 22,
  background: '#121212', border: '1px solid #333333', color: '#f5f5f5', fontSize: 15, lineHeight: '21px',
};
const SPEC_BUTTON: CSSProperties = { height: 48, minHeight: 48, borderRadius: 8, fontSize: 15, lineHeight: '21px' };
const SPEC_PRIMARY: CSSProperties = { ...SPEC_BUTTON, border: 'none', background: '#f5f5f5', color: '#111111', fontWeight: 700 };
const SPEC_SECOND: CSSProperties = { ...SPEC_BUTTON, border: '1px solid #777777', background: 'transparent', color: '#f5f5f5', fontWeight: 400 };
/** Spec 1-6: the title is an 18px h3 inside the card (no shell h1 above it). */
const SPEC_TITLE: CSSProperties = { margin: 0, fontSize: 18, lineHeight: '21px', fontWeight: 700, letterSpacing: 'normal' };
/** Spec 1-6: the buttons sit inside the card, under its content. */
const SPEC_ACTIONS: CSSProperties = { display: 'grid', gap: 14 };
/** The session ended: at the upload (its 401 words) or at the save. The only way on is to sign in again. */
const SIGNED_OUT = 'You are signed out. Sign in again to carry on.';
/** Signing out on this phone failed, so /auth would only send the person back here: stay, and keep the button. */
const SIGN_OUT_FAILED = 'That did not work. Check your connection and press Sign in again.';
const sessionEnded = (cause: unknown): boolean =>
  (cause instanceof DancerApiError && cause.code === 'not_signed_in') || (cause instanceof Error && cause.message === signUploadMessage(401));
const GUIDE_INK = 'var(--da-text)';

const GuideOverlay = () => (
  <svg viewBox="0 0 100 100" aria-hidden="true" data-testid="photo-guide" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
    <ellipse cx="50" cy="38" rx="17" ry="22" fill="none" style={{ stroke: GUIDE_INK }} strokeWidth="1" strokeDasharray="3 2.5" opacity="0.9" />
    <path d="M12 96 C14 74 30 66 50 66 C70 66 86 74 88 96" fill="none" style={{ stroke: GUIDE_INK }} strokeWidth="1" strokeDasharray="3 2.5" opacity="0.9" />
  </svg>
);

const PhotoScreen = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  // The shared cache write: it also fires profile_strength_70 when this photo takes the person across 70 (review S5).
  const putProfile = usePutMyDancerEdit();
  const profileQuery = useMyDancerEdit();
  const returnTo = returnPathFor(params.get('return'));
  // Audit L11: reached with ?return= (setup, Edit) the shell's tabs may be hidden (sign-up focus mode),
  // so pick and crop carry their own way back. Without it, the tabs are the way back.
  const hasReturn = params.get('return') !== null || params.get('back') !== null;
  const backTo = backPathFor(params.get('back'), params.get('return'), !requiredDone(profileQuery.data));
  const backLabel = backTo.split('?')[0] === APP_WELCOME_PATH ? 'Back to setup' : 'Back';
  // flags.dancerSignupPoster: only the sign-up walk (return starts with /app/welcome) gets the poster look. Off = main.
  const signup = flags.dancerSignupPoster && returnTo.startsWith(APP_WELCOME_PATH);
  const FACE_TONE = signup ? 'light' : FACE_TONE_BASE;
  const boxPx = signup ? SIGNUP_BOX : BOX; // displayed crop size; framing maths must follow it

  useEffect(() => countPhoto('photo_reached', 'ok'), []);
  const [phase, setPhase] = useState<Phase>('pick');
  const [decoded, setDecoded] = useState<DecodedPhoto | null>(null);
  const [view, setView] = useState<View>({ cx: 0, cy: 0, zoom: 1 });
  const [refusal, setRefusal] = useState<string | null>(null);
  // Sign-up only (spec Camera-off): the browser says camera access is blocked, so the camera button goes and a line says why.
  const [cameraOff, setCameraOff] = useState(false);
  useEffect(() => {
    if (!signup || typeof navigator === 'undefined' || !navigator.permissions?.query) return;
    let live = true;
    navigator.permissions.query({ name: 'camera' as PermissionName }).then(
      (st) => {
        if (live) setCameraOff(st.state === 'denied');
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [signup]);
  const [failure, setFailure] = useState<string | null>(null);
  const signedOut = failure === SIGNED_OUT || failure === SIGN_OUT_FAILED;
  const { signOut } = useAuth();
  const { pathname, search } = useLocation();
  const [leaving, setLeaving] = useState(false);
  // Sign out here first: while this browser still holds the dead session, /auth sends the person straight back.
  const signInAgain = async () => {
    setLeaving(true);
    const outcome = await signOut().catch(() => 'failed' as const);
    if (outcome === 'failed') {
      setLeaving(false);
      setFailure(SIGN_OUT_FAILED);
      return;
    }
    navigate(buildSignInHref(`${pathname}${search}`), { replace: true });
  };
  const [blob, setBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  const uploadedUrl = useRef<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);
  // flags.facePhoto (brief face-photo-s5): the crop is judged before the preview. Flag off: face.on is false and
  // every path below is main's.
  // flags.facePhoto2 (brief face-photo2-s4) wins over facePhoto: the crop is framed instead (ok / zoom / refused).
  const face2 = flags.facePhoto2;
  const face = useFaceCheck(flags.facePhoto || face2, face2);
  const spec = face2 && !GIG_POSTER_ENABLED && !signup;
  const specCard = spec ? SPEC_CARD : undefined;
  // facePhoto2: the zoomed square waiting for "Use this photo" (crop = the judged crop, shown as "Your photo").
  const [zoom, setZoom] = useState<{ crop: Blob; square: Blob } | null>(null);
  const [sending, setSending] = useState(false);
  // s4b: the zoom step's "Use this photo" is off offline / with no profile. ZoomConfirm (shared, not ours to edit)
  // only knows busy, which would also turn off Choose another; so its first button is set here after each commit.
  const zoomWrap = useRef<HTMLDivElement | null>(null);
  // s4b (review 3367-r1 B2): a save that ends after the screen has gone must not redirect a second time.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  const frozen = face.checking; // the judged crop is the shown crop: no drag, pinch, zoom or keys while it runs
  const refusalRef = useRef<HTMLDivElement | null>(null);
  // Walk 390x844: the box sits below the fold, under the sticky buttons. Bring it into view when it appears.
  const shownRefusal = face.refusal ?? face.frameRefusal;
  useEffect(() => {
    if (shownRefusal) countPhoto('photo_refused', 'refused');
    if (shownRefusal) refusalRef.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [shownRefusal]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  // Draw the crop box. Same renderCrop the final 1024px output uses, at box size.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (phase !== 'crop' || !decoded || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    renderCrop(ctx, decoded.source, decoded.rawW, decoded.rawH, decoded.orientation, view, canvas.width);
  }, [phase, decoded, view]);

  const cancelFace = face.cancel;
  const startOver = useCallback(() => {
    cancelFace();
    uploadedUrl.current = null;
    setDecoded(null);
    setBlob(null);
    setPreviewUrl(null);
    setFailure(null);
    setZoom(null);
    setPhase('pick');
  }, [cancelFace]);

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (face.on) face.cancel();
    setRefusal(null);
    setFailure(null);
    countPhoto('photo_picked', 'ok');
    const check = validateImageFile(file);
    if (check.ok === false) {
      countPhoto('photo_refused', 'wrong');
      setRefusal(check.message);
      setPhase('pick'); // from the refused card (s4b): the words show on the pick screen. Flag off: already there.
      return;
    }
    try {
      const photo = await photoScreenDeps.decode(file);
      uploadedUrl.current = null;
      setDecoded(photo);
      setView(initialView(photo.w, photo.h));
      setPhase('crop');
    } catch (err) {
      countPhoto('photo_refused', 'wrong');
      setPhase('pick');
      setRefusal(err instanceof DecodeError ? err.message : 'We could not open that photo. Choose a JPG, PNG or WebP photo instead.');
    }
  };

  const nudge = (dx: number, dy: number) => !frozen && decoded && setView((v) => panView(decoded.w, decoded.h, v, dx, dy, boxPx));
  const zoomTo = (zoom: number, px?: number, py?: number) => !frozen && decoded && setView((v) => zoomView(decoded.w, decoded.h, v, zoom, boxPx, px, py));

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (frozen) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: view.zoom };
    }
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const last = pointers.current.get(e.pointerId);
    if (!last || !decoded) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size >= 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.current.dist > 0) zoomTo(pinch.current.zoom * (dist / pinch.current.dist));
      return;
    }
    nudge(e.clientX - last.x, e.clientY - last.y);
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };
  const onWheel = (e: WheelEvent<HTMLDivElement>) => zoomTo(view.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (frozen) return; // keys keep their default (page scroll) while the crop is frozen
    const step = NUDGE;
    const map: Record<string, () => void> = {
      ArrowLeft: () => nudge(step, 0),
      ArrowRight: () => nudge(-step, 0),
      ArrowUp: () => nudge(0, step),
      ArrowDown: () => nudge(0, -step),
      '+': () => zoomTo(view.zoom * 1.1),
      '=': () => zoomTo(view.zoom * 1.1),
      '-': () => zoomTo(view.zoom / 1.1),
    };
    const run = map[e.key];
    if (run) {
      e.preventDefault();
      run();
    }
  };

  const renderOutput = (photo: DecodedPhoto) => {
    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    renderCrop(ctx, photo.source, photo.rawW, photo.rawH, photo.orientation, clampView(photo.w, photo.h, view), OUTPUT_SIZE);
    return toBlob(canvas);
  };

  const makePreview = async () => {
    if (!decoded) return;
    setFailure(null);
    try {
      let out: Blob;
      if (face.v2) {
        // Frame the rendered crop. refused: stay in the crop with the reason; zoom: wait for "Use this photo".
        // scale: the crop is resized to OUTPUT_SIZE, so "far" is judged on the person's own pixels. Never under 1:
        // the zoom square is cut from the 1024 output and saved as is, so it must stay at least 200px of it (main's rule).
        const framed = await face.frame(() => renderOutput(decoded), Math.max(1, OUTPUT_SIZE / cropRect(decoded.w, decoded.h, view).side));
        if (!framed || framed.outcome === 'refused') return;
        if (framed.outcome === 'zoom') {
          uploadedUrl.current = null;
          setZoom({ crop: framed.blob, square: framed.square });
          setPhase('zoom');
          return;
        }
        out = framed.blob;
      } else if (face.on) {
        // Render the crop as today, then judge THAT blob. A refusal keeps the crop with the box; null = stale or a 2nd tap.
        const judged = await face.judge(() => renderOutput(decoded));
        if (!judged || judged.outcome === 'refused') return;
        out = judged.blob;
      } else {
        out = await renderOutput(decoded);
      }
      uploadedUrl.current = null;
      setBlob(out);
      setPreviewUrl(URL.createObjectURL(out));
      setPhase('preview');
    } catch {
      setFailure('We could not prepare that photo. Take another, or choose a different one from your photos.');
    }
  };

  const current = profileQuery.data;
  const canUse = online && Boolean(current) && phase !== 'saving';

  const save = async () => {
    if (!blob || !current) return;
    setFailure(null);
    if (face.needsCheck(blob)) {
      // The first check could not run: one more try before anything is uploaded.
      const judged = await face.judge(async () => blob);
      if (!judged) return;
      if (judged.outcome === 'refused') {
        uploadedUrl.current = null;
        setBlob(null);
        setPreviewUrl(null);
        setPhase('crop');
        return;
      }
    }
    setPhase('saving');
    if (!(await persist(blob))) setPhase('preview');
  };

  /** Upload + save, then leave. false = failed: the words are set and the photo stays for a retry. */
  const persist = async (out: Blob): Promise<boolean> => {
    if (!current) return false;
    try {
      const { profile } = await replacePhoto({ blob: out, current, uploadedUrl: uploadedUrl.current }, photoScreenDeps.flow);
      countPhoto('photo_saved', 'ok');
      putProfile(profile);
      showShellToast('Saved');
      if (face.v2 && !alive.current) return true; // left during Saving (tab, hardware Back): stay where they went
      navigate(returnTo, { replace: true });
      return true;
    } catch (err) {
      countPhoto('photo_saved', 'error');
      const stage = err instanceof PhotoFlowError ? err.stage : 'upload';
      if (err instanceof PhotoFlowError && err.uploadedUrl) uploadedUrl.current = err.uploadedUrl;
      const cause = err instanceof PhotoFlowError ? err.cause : err;
      setFailure(
        sessionEnded(cause)
          ? SIGNED_OUT
          : stage === 'save' && cause instanceof DancerApiError && cause.code !== 'unknown'
          ? cause.message
          : stage === 'save'
            ? 'Your photo uploaded but we could not save it to your profile. Check your connection and try again.'
            : photoUploadFailureMessage(cause),
      );
      return false;
    }
  };

  /** facePhoto2: "Use this photo" on the zoom step saves the zoomed square only. A failure keeps it for a retry. */
  const saveZoomed = async () => {
    if (!zoom || sending || !canUse) return;
    setFailure(null);
    setSending(true);
    const ok = await persist(zoom.square);
    if (!ok) setSending(false);
  };

  const zoomUseOff = phase === 'zoom' && !sending && (!canUse || signedOut);
  useEffect(() => {
    const use = zoomWrap.current?.querySelector<HTMLButtonElement>('[data-testid="zoom-confirm"] > button');
    if (!use) return;
    use.disabled = sending || zoomUseOff;
    use.style.opacity = sending || zoomUseOff ? '0.6' : '1';
    use.style.cursor = sending || zoomUseOff ? 'not-allowed' : 'pointer';
  });

  const inputStyle = useMemo(() => ({ display: 'none' }) as const, []);
  const backLink = hasReturn ? (
    <Link to={backTo} replace className={LINK_GHOST} data-testid="photo-back">
      {backLabel}
    </Link>
  ) : null;

  // Review N8: each phase is its words in a Card, then its buttons pinned at the bottom (StickyActions, prototype .foot).
  // The bar sits OUTSIDE the Card: Card is overflow-hidden, which would stop it sticking.
  const pickActions = (
    <>
      {face.v2 ? (
        /* Spec 1: one button. Without capture, a phone's picker offers the camera and the library. */
        <label className={`${LINK_PRIMARY} cursor-pointer`} style={spec ? SPEC_PRIMARY : undefined}>
          Upload photo
          <input type="file" accept="image/*" onChange={onFile} style={inputStyle} data-testid="photo-input-library" aria-label="Upload photo" />
        </label>
      ) : (
        <>
          <label className={`${LINK_PRIMARY} cursor-pointer`}>
            Take photo
            <input type="file" accept="image/*" capture="user" onChange={onFile} style={inputStyle} data-testid="photo-input-camera" aria-label="Take photo" />
          </label>
          <label className={`${LINK_GHOST} cursor-pointer`}>
            Choose from my photos
            <input type="file" accept="image/*" onChange={onFile} style={inputStyle} data-testid="photo-input-library" aria-label="Choose from my photos" />
          </label>
        </>
      )}
      {backLink}
    </>
  );
  const cropActions = (
    <>
      <PrimaryButton disabled={frozen} onClick={() => void makePreview()} testId="photo-crop-done" style={spec ? SPEC_PRIMARY : undefined}>
        {frozen ? <>Checking your photo&hellip;</> : 'Next'}
      </PrimaryButton>
      {!signup && (
        <GhostButton disabled={frozen} data-checking={frozen || undefined} onClick={startOver} testId="photo-crop-another" style={spec ? SPEC_SECOND : undefined}>
          {face.v2 ? 'Choose another photo' : 'Choose a different photo'}
        </GhostButton>
      )}
      {!signup && backLink}
      {signup && <div className="photo-signup-why" />}
    </>
  );
  const refusedActions = (
    <>
      <label className={`${LINK_PRIMARY} cursor-pointer`} style={spec ? SPEC_PRIMARY : undefined} data-testid="photo-refused-another">
        Choose another photo
        <input type="file" accept="image/*" onChange={onFile} style={inputStyle} data-testid="photo-refused-input" aria-label="Choose another photo" />
      </label>
      {/* face-photo3: a face cut by the edge can be fixed here: back to the crop box, same photo. */}
      {face.frameRefusal?.verdict === 'cut' && (
        <GhostButton onClick={face.cancel} testId="photo-refused-move" style={spec ? SPEC_SECOND : undefined}>Move the photo</GhostButton>
      )}
      {backLink}
    </>
  );
  const cardTitle = spec ? <h3 style={SPEC_TITLE}>Add your photo</h3> : null;
  /** Spec look: the buttons inside the card. Otherwise the sticky bar after it (it cannot stick inside the Card). */
  const actions = (inCard: boolean, children: ReactNode) =>
    spec !== inCard ? null : spec ? (
      <div data-testid="photo-actions" style={SPEC_ACTIONS}>{children}</div>
    ) : (
      <StickyActions testId="photo-actions">{children}</StickyActions>
    );
  // facePhoto2, specs 3-6: a refused crop is its own card: rule, the refused crop with the reason, one button.
  const refused = face.v2 && face.frameRefusal ? face.frameRefusal : null;

  // Sign-up poster: offline on the preview is told on the preview itself (spec Offline), not in the status card above it.
  const offlineHere = !online && !(signup && (phase === 'preview' || phase === 'saving'));
  const hasStatus = profileQuery.isError || profileQuery.isLoading || offlineHere;
  return (
    <section
      data-testid="dancer-screen-photo"
      aria-labelledby={spec ? undefined : 'photo-title'}
      aria-label={spec ? 'Add your photo' : undefined}
      className={`photo-poster grid gap-[12px]${signup ? ' photo-signup' : ''}`}
    >
      {signup && phase !== 'pick' && <div className="photo-signup-top" />}
      {signup && phase === 'pick' && (
        <div className="photo-signup-top">
          <Link to={backTo} replace className="photo-signup-back" aria-label={backLabel} data-testid="photo-back">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
          </Link>
          <span className="photo-signup-n" aria-label="Step 8 of 9">8 of 9</span>
        </div>
      )}
      {!spec && (
        <ScreenTitle id="photo-title">
          {signup ? (phase === 'pick' ? 'Show us your face' : 'Your photo') : face.v2 ? 'Add your photo' : 'Your photo'}
        </ScreenTitle>
      )}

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
          {profileQuery.isLoading && <p className={NOTE_MUTED}>Loading&hellip;</p>}
          {offlineHere && (
            <p role="status" data-testid="photo-offline" className={NOTE_DANGER}>
              You are offline. You can still pick and crop a photo; saving needs a connection.
            </p>
          )}
        </Card>
      )}

      {phase === 'pick' && signup && (
        /* Sign-up poster look (spec Photo-compulsory / Photo-refused / Camera-off): the photo is compulsory, so there is
           no skip and "Use this photo" stays off until a photo is cropped. Same inputs and handlers as below. */
        <div data-testid="photo-pick" className="grid gap-[12px]">
          <p className="photo-signup-lead">{refusal ? 'Head and shoulders, facing the camera. This is how people find you.' : 'A photo is required. Partners and organisers need to know who you are.'}</p>
          {refusal ? (
            <p role="alert" data-testid="photo-refusal" className="photo-signup-err">
              {refusal}
            </p>
          ) : cameraOff ? (
            <p role="alert" data-testid="photo-camera-off" className="photo-signup-err">
              Your camera is blocked. Choose a photo from your phone instead.
            </p>
          ) : null}
          {!refusal && !cameraOff && <div className="photo-signup-face" aria-hidden="true">Your face, looking at the camera</div>}
          {cameraOff ? null : (
            <label className={`${LINK_GHOST} photo-signup-o cursor-pointer`}>
              Take photo
              <input type="file" accept="image/*" capture="user" onChange={onFile} style={inputStyle} data-testid="photo-input-camera" aria-label="Take photo" />
            </label>
          )}
          <label className={`${LINK_GHOST} photo-signup-o cursor-pointer`}>
            Choose from my photos
            <input type="file" accept="image/*" onChange={onFile} style={inputStyle} data-testid="photo-input-library" aria-label="Choose from my photos" />
          </label>
          {cameraOff ? null : (
            <p className="photo-signup-tc">
              If your camera does not open, allow camera access for this site in your browser settings, or choose from your photos instead.
            </p>
          )}
          <div className="photo-signup-foot" data-testid="photo-actions">
            <button type="button" disabled className="photo-signup-go" data-testid="photo-use">Use this photo</button>
            {/* A shown error line already says what to do (spec Photo-refused, Camera-off): the reason line stays empty. */}
            <div className="photo-signup-why">{refusal || cameraOff ? null : 'Add a photo to continue.'}</div>
          </div>
        </div>
      )}

      {phase === 'pick' && !signup && (
        <div data-testid="photo-pick" className="grid gap-[12px]">
          <Card variant="padded" className="photo-poster-card p-[14px] [&>*:first-child]:mt-0" style={specCard}>
            {cardTitle}
            {face.v2 ? (
              /* Spec 1: the rule, then the examples only while there is no saved photo (12/14 drop them). */
              <div className="grid gap-[14px]">
                <FaceRule v2 />
                {!current?.avatar_url && <FaceExamples v2 />}
              </div>
            ) : (
              <>
                {face.on && (
                  <div className="grid gap-[8px]">
                    <FaceRule />
                    <FaceExamples />
                  </div>
                )}
                <p className={NOTE_MUTED}>
                  {face.on ? 'This is how people find you.' : 'Head and shoulders, facing the camera. This is how people find you.'}
                </p>
                <p className={NOTE_MUTED}>
                  If your camera does not open, allow camera access for this site in your browser settings, or choose from your photos instead.
                </p>
              </>
            )}
            {refusal && (
              <p role="alert" data-testid="photo-refusal" className={NOTE_DANGER}>
                {refusal} Pick another photo to carry on.
              </p>
            )}
            {current?.avatar_url && !face.v2 && (
              <p className={NOTE_MUTED}>
                Your current photo stays until you save a new one.
              </p>
            )}
            {actions(true, pickActions)}
          </Card>
          {actions(false, pickActions)}
        </div>
      )}

      {phase === 'crop' && decoded && refused && (
        /* facePhoto2, specs 3-6: rule, the refused crop with the reason, ONE "Choose another photo" (it opens the
           picker). No crop box, slider or Next; nothing was uploaded. The help link comes from the 2nd refusal. */
        <div data-testid="photo-refused" className="grid gap-[12px]">
          <Card variant="padded" className="photo-poster-card p-[14px] [&>*:first-child]:mt-0" style={specCard}>
            {cardTitle}
            <FaceRule v2 />
            <div ref={refusalRef} className={spec ? undefined : 'mt-[8px]'}>
              <FaceRefusal
                verdict="none" /* unused: words given */
                words={frameWords(refused.verdict, true)}
                photoUrl={refused.url}
                canZoom
                tone={FACE_TONE}
                showHelp={face.showHelp}
              />
            </div>
            {failure && <p role="alert" className={NOTE_DANGER}>{failure}</p>}
            {actions(true, refusedActions)}
          </Card>
          {actions(false, refusedActions)}
        </div>
      )}

      {phase === 'crop' && decoded && !refused && (
        <div data-testid="photo-crop" className="grid gap-[12px]">
          <Card variant="padded" className="photo-poster-card p-[14px] [&>*:first-child]:mt-0" style={specCard}>
            {cardTitle}
            {/* face-photo3: while the check runs its panel takes the place of the rule and the hint, above the photo, so it is seen without scrolling. */}
            {frozen && face.v2 && <FaceChecking tone={FACE_TONE} />}
            {face.v2 && !signup && !frozen && <FaceRule v2 />}
            {!(frozen && face.v2) && <p className={`${NOTE_MUTED}${signup ? ' photo-signup-hint' : ''}`}>
              Drag to position, pinch or use the slider to zoom. Keep your head and shoulders inside the outline.
            </p>}
            <div
              role="application"
              tabIndex={0}
              aria-label="Photo crop. Arrow keys move the photo, plus and minus zoom."
              data-testid="photo-crop-box"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onWheel={onWheel}
              onKeyDown={onKey}
              style={{ position: 'relative', width: boxPx, maxWidth: '100%', aspectRatio: '1 / 1', margin: '12px auto 0', borderRadius: 12, overflow: 'hidden', touchAction: 'none', background: PHOTO_WELL }}
            >
              <canvas ref={canvasRef} width={600} height={600} style={{ width: '100%', height: '100%', display: 'block' }} />
              {signup && <span className="photo-signup-sr">Your photo</span>}
              {!signup && <GuideOverlay />}
            </div>
            <label style={{ display: 'block', marginTop: 12, fontSize: 14 }}>
              {!signup && 'Zoom'}
              <input
                aria-label={signup ? 'Zoom' : undefined}
                type="range"
                min={1}
                max={MAX_ZOOM}
                step={0.01}
                value={view.zoom}
                disabled={frozen}
                onChange={(e) => zoomTo(Number(e.target.value))}
                style={{ width: '100%', minHeight: 44 }}
                data-testid="photo-zoom"
              />
            </label>
            {signup && (
              <GhostButton className="photo-signup-o" disabled={frozen} data-checking={frozen || undefined} onClick={startOver} testId="photo-crop-another">
                Choose a different photo
              </GhostButton>
            )}
            {face.refusal && (
              <div ref={refusalRef} className="mt-[8px]">
                <FaceRefusal verdict={face.refusal.verdict} photoUrl={face.refusal.url} canZoom tone={FACE_TONE} showHelp={face.showHelp} />
              </div>
            )}

            {failure && <p role="alert" className={NOTE_DANGER}>{failure}</p>}
            {actions(true, cropActions)}
          </Card>
          {actions(false, cropActions)}
        </div>
      )}

      {phase === 'zoom' && zoom && (
        /* facePhoto2 (spec 2): the crop beside the zoomed square; only the square is saved, only after the tap. */
        <div data-testid="photo-zoom-step" className="grid gap-[12px]">
          <Card variant="padded" className="photo-poster-card p-[14px] [&>*:first-child]:mt-0" style={specCard}>
            <div ref={zoomWrap} data-use-off={zoomUseOff || undefined}>
            <ZoomConfirm
              original={zoom.crop}
              zoomed={zoom.square}
              faces={1}
              tone={FACE_TONE}
              poster={signup}
              busy={sending}
              onUse={() => void saveZoomed()}
              onChooseAnother={startOver}
            />
            </div>
            {sending && <p role="status" className={NOTE_MUTED}>Saving&hellip;</p>}
            {failure && (
              <p role="alert" data-testid="photo-failure" className={NOTE_DANGER}>
                {failure}
              </p>
            )}
            {signedOut && <GhostButton className="mt-[8px]" disabled={leaving} onClick={() => void signInAgain()} testId="photo-sign-in">Sign in again</GhostButton>}
            {!online && <p className={NOTE_MUTED}>Use this photo is off until you are back online.</p>}
            {profileQuery.isError && <p className={NOTE_MUTED}>Use this photo is off until your profile has loaded. Press Try again above.</p>}
            {/* Review 3367-r1 B2: no Back while Saving (the save would still land and redirect again). */}
            {spec && !signup && backLink && !sending && <div className="grid">{backLink}</div>}
          </Card>
          {!spec && !signup && backLink && !sending && <div className="grid">{backLink}</div>}
        </div>
      )}

      {(phase === 'preview' || phase === 'saving') && previewUrl && (
        <div data-testid="photo-preview" className="grid gap-[12px]">
          <Card variant="padded" className="photo-poster-card p-[14px] [&>*:first-child]:mt-0">
            {signup && !online && (
              <p role="status" data-testid="photo-offline" className="photo-signup-offline">
                You are offline. You can still pick and crop a photo; saving needs a connection.
              </p>
            )}
            {signup && online && (
              <p className={`${NOTE} rounded-[12px] border border-[var(--line)] px-[12px] py-[10px] text-center text-[var(--fg)] photo-signup-hint`}>
                This is how people will see you.
              </p>
            )}
            <div data-testid={signup ? 'poster-photo-face' : undefined} style={{ width: '50%', aspectRatio: '1 / 1', margin: '0 auto', borderRadius: 12, overflow: 'hidden', background: PHOTO_WELL }}>
              {signup && <span className="photo-signup-sr">Your photo</span>}
              <img src={previewUrl} alt="Your new photo" loading="eager" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            </div>
            {!signup && (
              <p className={`${NOTE} rounded-[12px] border border-[var(--line)] px-[12px] py-[10px] text-center text-[var(--fg)]`}>
                This is how people will see you.
              </p>
            )}
            {failure && (
              <p role="alert" data-testid="photo-failure" className={NOTE_DANGER}>
                {failure}
              </p>
            )}
            {signup && online && (
              <GhostButton className="photo-signup-o" disabled={phase === 'saving' || frozen} data-checking={frozen || undefined} onClick={startOver} testId="photo-another">
                Take another
              </GhostButton>
            )}
            {!online && !signup && (
              <p className={NOTE_MUTED}>
                Use this photo is off until you are back online.
              </p>
            )}
            {profileQuery.isError && (
              <p className={NOTE_MUTED}>
                Use this photo is off until your profile has loaded. Press Try again above.
              </p>
            )}
          </Card>
          <StickyActions testId="photo-actions">
            {signedOut ? (
              <PrimaryButton disabled={leaving} onClick={() => void signInAgain()} testId="photo-sign-in">Sign in again</PrimaryButton>
            ) : (
              <PrimaryButton disabled={!canUse || frozen} onClick={() => void save()} testId="photo-use">
                {frozen ? <>Checking your photo&hellip;</> : phase === 'saving' ? 'Saving\u2026' : failure ? 'Try again' : 'Use this photo'}
              </PrimaryButton>
            )}
            {!signup && (
              <GhostButton disabled={phase === 'saving' || frozen} data-checking={frozen || undefined} onClick={startOver} testId="photo-another">
                Take another
              </GhostButton>
            )}
            {signup && <div className="photo-signup-why" />}
          </StickyActions>
        </div>
      )}
    </section>
  );
};

export default PhotoScreen;
