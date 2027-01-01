import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { findFace, warmFaceFinder, type FrameRefusal } from '@/lib/faceFrame';
import { checkFacePhoto } from '@/lib/photoAiCheck';
import { signUploadMessage } from '@/lib/uploadToR2';
import { uploadErrorMessage, validateImageFile } from '@/lib/upload-validation';
import {
  MAX_ZOOM,
  OUTPUT_QUALITY,
  OUTPUT_SIZE,
  clampView,
  cropRect,
  panView,
  renderCrop,
  zoomView,
  type View,
} from '@/modules/dancer-app/screens/photo/cropModel';
import { DecodeError, type DecodedPhoto } from '@/modules/dancer-app/screens/photo/decodeImage';
import { photoScreenDeps } from '@/modules/dancer-app/screens/photo/photoScreenDeps';
import { CoupleTick, FaceChecking, FaceExamples, FaceRefusal, FaceRule, frameWords, type FaceTone } from '@/components/profile/FacePhotoParts';
import { useFaceRefusal } from '@/components/profile/useFaceRefusal';
import { ZoomConfirm } from '@/components/profile/ZoomConfirm';
import { cutOutPhoto } from '@/lib/photoCutout';

/**
 * face-photo3: the ONE photo uploader. The dancer app photo screen, the teacher page, the
 * organiser sign-up, the raffle winner step and the old-photo sheet all render this file:
 * same buttons, same words, same five examples, same move-the-photo box, same checking
 * panel, same refusals. A page gives it only its colours (tone, skin), where the buttons
 * sit (frame) and how a photo is sent (send). It only shows things: the check, the
 * decode and the send are handed in or imported, never written here.
 * Sizes are px, not rem: the public site's html font-size is ~13.5px on phones.
 */

/** Where the uploader is, for the page around it (hide its own Continue, lock its Back...). */
export type FaceStage = 'idle' | 'move' | 'checking' | 'refused' | 'tomorrow' | 'zoom' | 'preview' | 'saving';

/** What the uploader is showing, for a page that draws the top of the step itself (head). */
export type FaceStep = 'start' | 'move' | 'refused' | 'tomorrow' | 'zoom' | 'cutting' | 'ready' | 'failed';

/** What the photo sent looks like: cut out, or the original after two failed removals. */
export type PhotoBackground = 'removed' | 'as-is';

/** What a page's send() throws. signed-out: offer sign in. save: uploaded, not saved. upload: nothing went up. */
export class FaceSendError extends Error {
  kind: 'signed-out' | 'upload' | 'save';
  constructor(kind: 'signed-out' | 'upload' | 'save', message = '') {
    super(message);
    this.name = 'FaceSendError';
    this.kind = kind;
  }
}
/** Any upload failure as a FaceSendError (the 401 words of lib/uploadToR2 mean signed out). */
export const faceSendError = (cause: unknown): FaceSendError => {
  if (cause instanceof FaceSendError) return cause;
  const signedOut = cause instanceof Error && cause.message === signUploadMessage(401);
  return new FaceSendError(signedOut ? 'signed-out' : 'upload', signedOut ? '' : uploadErrorMessage(cause));
};

type Skin = { className?: string; style?: React.CSSProperties };

export interface FaceUploaderProps {
  /** The photo live now (null or '' = none). It stays until send() ends well. */
  value: string | null;
  /** Upload the accepted photo and hand it to the page (or save it). Throws FaceSendError. */
  send(photo: Blob, background: PhotoBackground): Promise<void>;
  tone: FaceTone;
  /** The page cannot go on without a photo: the "try again tomorrow" words say so. */
  required?: boolean;
  /** After a "more than one person" refusal, offer "We are a couple act". */
  allowCouple?: boolean;
  /** The page is saving and will leave: no new photo can be picked. */
  disabled?: boolean;
  /** Shows the red Remove on the live photo. */
  onRemove?(): void;
  /** "Sign in", shown after a send that found the person signed out. */
  onSignIn(): void;
  onStage?(stage: FaceStage): void;
  /** The page's own reason why "Use this photo" is off (e.g. the profile has not loaded). */
  useOff?: string | null;
  /** The page's own button colours. Left out: ink on the page, like ZoomConfirm. */
  skin?: { primary?: Skin; second?: Skin };
  /** The page's own picture, title and words, drawn first in every step: the uploader then leaves its own out. photo: the live or new photo, if the step has one. */
  head?(step: FaceStep, photo: React.ReactNode): React.ReactNode;
  /** Where the page puts the buttons (e.g. a bar pinned to the bottom); actions is null when a step has none. Left out: under the content. */
  frame?(content: React.ReactNode, actions: React.ReactNode): React.ReactNode;
}

type Phase = 'idle' | 'move' | 'refused' | 'zoom' | 'preview';
type Shot = { blob: Blob; url: string };
/** The accepted photo, and its cut-out once there is one. ready without a cut-out: two removals failed and the person took the original. */
type Out = Shot & { cut: Shot | null; state: 'cutting' | 'failed' | 'ready' };
const shot = (blob: Blob): Shot => ({ blob, url: URL.createObjectURL(blob) });

const BOX = 300; // CSS px of the square move-the-photo box (never wider than the page, never over 36% of the screen's height)
const NUDGE = 12; // box px per arrow key press
const START_ZOOM = 1.15;
const MAX_CUTS = 2; // failed removals before the original is accepted

/* ---------- the words (one wording on all five screens) ---------- */
const PICK = 'Upload photo';
const ANOTHER = 'Choose another photo';
export const MOVE_HINT = 'Drag to position, pinch or use the slider to zoom. Keep your head and shoulders inside the outline.';
export const PREVIEW = 'This is how people will see you.';
const CUTTING = 'Removing the background\u2026';
export const CUT_FAILED = 'That did not work';
export const CUT_FAILED_WHY = 'We could not remove the background. Try again, or choose another photo.';
const AS_IS = 'Use my photo as it is';
const OLD_STAYS = 'Your old photo is still up.';
const OFFLINE = 'You are offline. You can still pick and crop a photo; saving needs a connection.';
const USE_OFF_OFFLINE = 'Use this photo is off until you are back online.';
const SIGNED_OUT = 'You were signed out, so your new photo was not saved.';
const UPLOAD_FAILED = 'Photo upload failed. Check your connection and try again.';
const SAVE_FAILED = 'Your photo uploaded but we could not save it to your profile. Check your connection and try again.';
const CANNOT_OPEN = 'We could not open that photo. Choose a JPG, PNG or WebP photo instead.';
const CANNOT_PREPARE = 'We could not prepare that photo. Choose another photo.';
/** 10 drawing or AI refusals in one day: the next photo is not checked and not saved. */
const TOMORROW = 'Try again tomorrow. Too many of your photos today were drawings or AI pictures, so we can\u2019t check another one until tomorrow.';
const TOMORROW_NEEDED = 'You need a photo to carry on. Come back tomorrow and upload a real photo of you.';
const TOMORROW_FREE = 'Come back tomorrow and upload a real photo of you.';
const TOMORROW_OFF = 'Upload photo is off until tomorrow.';

const toBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not prepare the photo'))), 'image/jpeg', OUTPUT_QUALITY),
  );

/** White under the photo: a see-through PNG would turn black when saved as a JPEG. */
const paper = (ctx: CanvasRenderingContext2D, size: number) => {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
};

const BUTTON: React.CSSProperties = {
  display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: 48, minHeight: 48, boxSizing: 'border-box',
  borderRadius: 8, fontSize: 15, lineHeight: '21px', fontFamily: 'inherit', padding: '0 14px', textAlign: 'center',
};

interface FaceButtonProps {
  kind: 'primary' | 'second';
  tone: FaceTone;
  skin: FaceUploaderProps['skin'];
  /** Set on the primary button only: the step's main button. */
  mainRef: React.RefObject<HTMLButtonElement>;
  testId: string;
  off?: boolean;
  onClick(): void;
  children: React.ReactNode;
}

/** Every button of the uploader: the page's own colours (skin), or ink on the page. */
function FaceButton({ kind, tone, skin, mainRef, testId, off = false, onClick, children }: FaceButtonProps) {
  const own = skin?.[kind];
  const ink = tone === 'dark' ? '#f5f5f5' : '#17141a';
  const offStyle: React.CSSProperties = off ? { opacity: 0.6, cursor: 'not-allowed' } : { cursor: 'pointer' };
  const style: React.CSSProperties = own
    ? { ...own.style, ...offStyle }
    : kind === 'primary'
      ? { ...BUTTON, fontWeight: 700, border: 'none', background: ink, color: tone === 'dark' ? '#111111' : '#ffffff', ...offStyle }
      : { ...BUTTON, fontWeight: 400, border: '1px solid #777777', background: 'transparent', color: ink, ...offStyle };
  return (
    <button ref={kind === 'primary' ? mainRef : undefined} type="button" data-testid={testId} disabled={off} onClick={onClick} className={own?.className} style={style}>
      {children}
    </button>
  );
}

const Guide = () => (
  <svg viewBox="0 0 100 100" aria-hidden="true" data-testid="face-guide" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
    <ellipse cx="50" cy="38" rx="17" ry="22" fill="none" stroke="#ffffff" strokeWidth="1" strokeDasharray="3 2.5" opacity="0.9" />
    <path d="M12 96 C14 74 30 66 50 66 C70 66 86 74 88 96" fill="none" stroke="#ffffff" strokeWidth="1" strokeDasharray="3 2.5" opacity="0.9" />
  </svg>
);

export function FaceUploader({
  value, send, tone, required = false, allowCouple = false, disabled = false, onRemove, onSignIn, onStage, useOff = null, skin, head, frame,
}: FaceUploaderProps) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [decoded, setDecoded] = useState<DecodedPhoto | null>(null);
  const [view, setView] = useState<View>({ cx: 0, cy: 0, zoom: 1 });
  const [checking, setChecking] = useState(false);
  /** A picked photo is being opened and its face looked for (a big photo takes a moment): the page waits for this too. */
  const [opening, setOpening] = useState(false);
  const [saving, setSaving] = useState(false);
  /** A picked file that is not a photo we can open. */
  const [wrong, setWrong] = useState<string | null>(null);
  const [failure, setFailure] = useState<FaceSendError | null>(null);
  const [zoom, setZoom] = useState<{ crop: Blob; square: Blob } | null>(null);
  const [out, setOut] = useState<Out | null>(null);
  /** Background removals that failed since the last one that worked; another photo does not reset it. */
  const [cutAttempts, setCutAttempts] = useState(0);
  const [couple, setCouple] = useState(false);
  const [coupleShown, setCoupleShown] = useState(false);
  /** The day's limit of drawing or AI refusals is reached: nothing more is checked until tomorrow. */
  const [limit, setLimit] = useState(false);
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  /** A saved photo whose file no longer loads: the plain disc shows, never a broken-image icon. */
  const [broken, setBroken] = useState<string | null>(null);
  const refused = useFaceRefusal<FrameRefusal>();
  const input = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const zoomWrap = useRef<HTMLDivElement>(null);
  /** The step's main button, wherever the page puts it. */
  const main = useRef<HTMLButtonElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);
  /** The picked file behind `decoded`: the check remembers its answer by it. */
  const picked = useRef<File | null>(null);
  const run = useRef(0);
  /** A check or a send has started: a second tap before the next render does nothing. */
  const acting = useRef(false);
  const alive = useRef(true);
  /** Stops the cut-out under way (and its worker). */
  const cutter = useRef<AbortController | null>(null);

  useEffect(() => {
    alive.current = true;
    warmFaceFinder(); // the move box waits at most 1.5 s for it, so it starts loading now
    return () => { alive.current = false; cutter.current?.abort(); };
  }, []);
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
  const outUrl = out?.url ?? null;
  useEffect(() => () => { if (outUrl) URL.revokeObjectURL(outUrl); }, [outUrl]);
  const cutUrl = out?.cut?.url ?? null;
  useEffect(() => () => { if (cutUrl) URL.revokeObjectURL(cutUrl); }, [cutUrl]);

  const stage: FaceStage = saving ? 'saving' : checking || opening ? 'checking' : limit ? 'tomorrow' : phase;
  const stageCb = useRef(onStage);
  useLayoutEffect(() => { stageCb.current = onStage; });
  useEffect(() => { stageCb.current?.(stage); }, [stage]);
  useEffect(() => () => { stageCb.current?.('idle'); }, []);
  // Fit: when the step changes, the step's main button is brought on screen (a long page, a sheet, a short phone).
  const opened = useRef(false);
  useEffect(() => {
    if (!opened.current) { opened.current = true; return; } // not on first paint: the page opens where it opens
    const el = phase === 'zoom' ? zoomWrap.current?.querySelector<HTMLButtonElement>('[data-testid="zoom-confirm"] > button') : main.current;
    el?.scrollIntoView?.({ block: 'nearest' });
  }, [stage, phase]);

  // The move-the-photo box: the same renderCrop the final 1024px photo uses, at box size.
  useEffect(() => {
    const el = canvas.current;
    if (phase !== 'move' || !decoded || !el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    paper(ctx, el.width);
    renderCrop(ctx, decoded.source, decoded.rawW, decoded.rawH, decoded.orientation, view, el.width);
  }, [phase, decoded, view]);

  // A finger still down when the box goes away never lifts on it: it must not count as half a pinch later.
  useEffect(() => { pointers.current.clear(); pinch.current = null; }, [phase]);

  const locked = opening || checking || saving;
  const boxPx = () => box.current?.clientWidth || BOX;
  const openPicker = () => { if (!locked && !limit && !disabled) input.current?.click(); };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // the same file again is checked again
    if (!file || locked || limit) return;
    const mine = ++run.current;
    cutter.current?.abort();
    const live = () => alive.current && run.current === mine;
    setWrong(null);
    setFailure(null);
    const backToStart = (words: string) => {
      refused.clear();
      setDecoded(null);
      setZoom(null);
      setOut(null);
      setWrong(words);
      setPhase('idle');
    };
    const valid = validateImageFile(file);
    if (valid.ok === false) return backToStart(valid.message);
    setOpening(true);
    try {
      const photo = await photoScreenDeps.decode(file);
      if (!live()) return;
      // The box opens on the face, found on the whole picture; no face found = near the top. Never blocks.
      const face = await findFace(photo).catch(() => null);
      if (!live()) return;
      refused.clear();
      setZoom(null);
      setOut(null);
      picked.current = file;
      setDecoded(photo);
      // Starts a little zoomed in, so the photo can be dragged at once (a square photo cannot move at zoom 1).
      const at = face ? { cx: face.x * photo.w, cy: face.y * photo.h } : { cx: photo.w / 2, cy: 0 };
      setView(clampView(photo.w, photo.h, { ...at, zoom: START_ZOOM }));
      setPhase('move');
    } catch (err) {
      if (live()) backToStart(err instanceof DecodeError ? err.message : CANNOT_OPEN);
    } finally {
      if (live()) setOpening(false);
    }
  };

  const renderOutput = (photo: DecodedPhoto) => {
    const el = document.createElement('canvas');
    el.width = OUTPUT_SIZE;
    el.height = OUTPUT_SIZE;
    const ctx = el.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    paper(ctx, OUTPUT_SIZE);
    renderCrop(ctx, photo.source, photo.rawW, photo.rawH, photo.orientation, clampView(photo.w, photo.h, view), OUTPUT_SIZE);
    return toBlob(el);
  };

  /** After the checks pass, or on Try again: cut the background off. Failed, too slow or not loaded counts as one failed removal. */
  const startCut = (blob: Blob) => {
    cutter.current?.abort();
    const mine = new AbortController();
    cutter.current = mine;
    setFailure(null);
    setOut({ ...shot(blob), cut: null, state: 'cutting' });
    setPhase('preview');
    void cutOutPhoto(blob, mine.signal).catch(() => null).then((cut) => {
      if (mine.signal.aborted) return; // another photo, back to the move box, tried again, or the page is gone
      setCutAttempts((n) => (cut ? 0 : n + 1));
      setOut((o) => (o ? { ...o, state: cut ? 'ready' : 'failed', cut: cut ? shot(cut) : null } : o));
    });
  };

  /** Checks the photo as moved. Nothing is sent here. recheck: the same photo again (the couple tick), not counted twice. */
  const check = async (faces: 1 | 2, recheck = false) => {
    const file = picked.current;
    if (!decoded || !file || locked || limit || acting.current) return;
    acting.current = true;
    const mine = ++run.current;
    const live = () => alive.current && run.current === mine;
    setFailure(null);
    setWrong(null);
    setChecking(true);
    setPhase('move');
    try {
      const crop = await renderOutput(decoded);
      // scale: the crop is resized to OUTPUT_SIZE, so "far" is judged on the person's own pixels.
      const r = await checkFacePhoto(crop, file, { faces, scale: Math.max(1, OUTPUT_SIZE / cropRect(decoded.w, decoded.h, view).side) });
      if (!live()) return;
      if (r.kind === 'tomorrow') {
        refused.refuse('drawn', crop, false); // shown beside the words; not checked, so not counted
        setLimit(true);
        setPhase('refused');
        return;
      }
      if (r.kind === 'refused') {
        refused.refuse(r.reason, crop, !recheck);
        if (allowCouple && r.reason === 'many') setCoupleShown(true);
        setPhase('refused');
        return;
      }
      refused.clear();
      if (r.kind === 'zoom') {
        setZoom({ crop, square: r.blob });
        setPhase('zoom');
        return;
      }
      startCut(crop);
    } catch {
      if (live()) setWrong(CANNOT_PREPARE);
    } finally {
      acting.current = false;
      if (live()) setChecking(false);
    }
  };

  const offWhy = !online ? USE_OFF_OFFLINE : useOff;
  /** "Use this photo": the only moment anything is sent. A failure keeps the photo for "Try again". */
  const use = async (photo: Blob, background: PhotoBackground) => {
    if (locked || offWhy || acting.current) return;
    acting.current = true;
    setFailure(null);
    setSaving(true);
    try {
      await send(photo, background);
      if (!alive.current) return;
      setDecoded(null);
      setZoom(null);
      setOut(null);
      setPhase('idle');
    } catch (err) {
      if (alive.current) setFailure(faceSendError(err));
    } finally {
      acting.current = false;
      if (alive.current) setSaving(false);
    }
  };

  const tickCouple = (checked: boolean) => {
    setCouple(checked);
    void check(checked ? 2 : 1, true);
  };

  /* ---------- moving the photo ---------- */
  const nudge = (dx: number, dy: number) => !locked && decoded && setView((v) => panView(decoded.w, decoded.h, v, dx, dy, boxPx()));
  const zoomTo = (to: number) => !locked && decoded && setView((v) => zoomView(decoded.w, decoded.h, v, to, boxPx()));
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (locked) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: view.zoom };
    }
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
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
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (locked) return; // keys keep their default (page scroll) while the photo is checked
    const map: Record<string, () => void> = {
      ArrowLeft: () => nudge(NUDGE, 0),
      ArrowRight: () => nudge(-NUDGE, 0),
      ArrowUp: () => nudge(0, NUDGE),
      ArrowDown: () => nudge(0, -NUDGE),
      '+': () => zoomTo(view.zoom * 1.1),
      '=': () => zoomTo(view.zoom * 1.1),
      '-': () => zoomTo(view.zoom / 1.1),
    };
    const go = map[e.key];
    if (go) {
      e.preventDefault();
      go();
    }
  };

  const signedOut = failure?.kind === 'signed-out';
  /** What "Use this photo" sends: the cut-out, or the original once two removals have failed. */
  const chosen = out ? out.cut ?? out : null;

  /** Back to the move box with the same photo; a cut-out under way is dropped. */
  const moveAgain = () => {
    run.current++;
    cutter.current?.abort();
    setFailure(null);
    setZoom(null);
    setOut(null);
    setPhase('move');
  };

  /** Cancel after a failed send or removal: the new photo goes, the live one stays. */
  const dropPhoto = () => {
    run.current++;
    cutter.current?.abort();
    setFailure(null);
    setDecoded(null);
    setZoom(null);
    setOut(null);
    setPhase('idle');
  };

  /* ---------- the looks ---------- */
  const ink = tone === 'dark' ? '#f5f5f5' : '#17141a';
  const bad = tone === 'dark' ? 'rgb(255, 122, 112)' : '#b3261e';
  const line = tone === 'dark' ? 'rgba(255, 255, 255, 0.22)' : 'rgba(0, 0, 0, 0.16)';
  const note: React.CSSProperties = { margin: 0, fontSize: 14, lineHeight: '20px' };
  const quiet: React.CSSProperties = { ...note, opacity: 0.75 };
  const alert: React.CSSProperties = { ...note, fontWeight: 700, color: bad };

  const look = { tone, skin, mainRef: main };

  const has = Boolean(value);
  const liveImg = (size: number | string) => has && broken !== value && (
    <img data-testid="face-live" onError={() => setBroken(value)} src={value ?? ''} alt="Your photo" loading="eager" style={{ display: 'block', width: size, height: size, borderRadius: '50%', objectFit: 'cover' }} />
  );
  const livePhoto = (
    <div style={{ display: 'flex', justifyContent: 'center' }}>
      <div style={{ position: 'relative', width: 96, height: 96, flex: 'none' }}>
        {liveImg(96) || (
          <div data-testid="face-empty" style={{ width: 96, height: 96, borderRadius: '50%', background: 'rgba(136, 136, 136, 0.267)' }} />
        )}
        {has && onRemove && (
          <button
            type="button"
            aria-label="Remove photo"
            data-testid="face-remove"
            disabled={locked || disabled}
            onClick={onRemove}
            style={{ position: 'absolute', top: -14, right: -14, width: 44, height: 44, padding: 0, border: 'none', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
          >
            <span style={{ width: 26, height: 26, borderRadius: '50%', background: 'rgb(192, 54, 44)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </span>
          </button>
        )}
      </div>
    </div>
  );
  const newPhoto = out && chosen && <img data-testid="face-preview" src={chosen.url} alt="Your new photo" loading="eager" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: out.state === 'ready' ? 1 : 0.45 }} />;
  // A cut-out is see-through: it sits on paper, never on black.
  const newPhotoBox = <div style={{ width: '50%', aspectRatio: '1 / 1', margin: '0 auto', borderRadius: 12, overflow: 'hidden', background: out?.cut ? '#fffaf0' : '#0b0b0b' }}>{newPhoto}</div>;
  const offline = !online && <p role="status" data-testid="face-offline" style={alert}>{OFFLINE}</p>;
  const wrongLine = wrong && <p role="alert" data-testid="face-wrong" style={alert}>{wrong} Pick another photo to carry on.</p>;
  const failureLine = failure && (
    <p role="alert" data-testid="face-failure" style={alert}>
      {failure.kind === 'signed-out' ? SIGNED_OUT : failure.message || (failure.kind === 'save' ? SAVE_FAILED : UPLOAD_FAILED)}
      {has && <> {OLD_STAYS}</>}
    </p>
  );
  const offLine = offWhy && <p data-testid="face-use-off" style={quiet}>{offWhy}</p>;

  let step: FaceStep = 'start';
  let content: React.ReactNode;
  let actions: React.ReactNode;
  if (limit) {
    step = 'tomorrow';
    // Try again tomorrow: the photo was not checked and not saved; the live photo (if any) stays.
    content = (
      <>
        {has && livePhoto}
        <FaceRefusal verdict="none" words={TOMORROW} photoUrl={refused.refusal?.url ?? null} canZoom={false} tone={tone} showHelp />
        <p data-testid="face-tomorrow" style={{ ...note, fontWeight: 700 }}>{has ? OLD_STAYS : required ? TOMORROW_NEEDED : TOMORROW_FREE}</p>
        {/* The reason the button under it is off. */}
        <p data-testid="face-pick-off" style={quiet}>{TOMORROW_OFF}</p>
      </>
    );
    actions = <FaceButton key="face-pick" {...look} kind="primary" testId="face-pick" off onClick={() => undefined}>{PICK}</FaceButton>;
  } else if (phase === 'move' && decoded) {
    step = 'move';
    content = (
      <>
        {offline}
        {/* While the check runs its panel takes the place of the rule and the hint, above the photo. */}
        {checking ? <FaceChecking couple={couple} tone={tone} /> : (
          <>
            {!head && <><FaceRule /><p style={quiet}>{MOVE_HINT}</p></>}
          </>
        )}
        <div
          ref={box}
          role="application"
          tabIndex={0}
          aria-label="Move the photo. Arrow keys move it, plus and minus zoom."
          data-testid="face-move-box"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={(e) => zoomTo(view.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))}
          onKeyDown={onKey}
          style={{ position: 'relative', width: `min(${BOX}px, 36dvh)`, maxWidth: '100%', aspectRatio: '1 / 1', margin: '0 auto', borderRadius: 12, overflow: 'hidden', touchAction: 'none', background: '#0b0b0b' }}
        >
          <canvas ref={canvas} width={600} height={600} style={{ width: '100%', height: '100%', display: 'block' }} />
          <Guide />
        </div>
        {/* One row: the word beside the slider, so the button under it stays on screen. */}
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, lineHeight: '20px' }}>
          Zoom
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={view.zoom}
            disabled={locked}
            onChange={(e) => zoomTo(Number(e.target.value))}
            style={{ display: 'block', flex: '1 1 0', minWidth: 0, minHeight: 44 }}
            data-testid="face-zoom"
          />
        </label>
        {wrongLine}
      </>
    );
    actions = (
      <>
        <FaceButton key="face-next" {...look} kind="primary" testId="face-next" off={locked} onClick={() => void check(couple ? 2 : 1)}>{checking ? <>Checking your photo&hellip;</> : head ? 'Use this photo' : 'Next'}</FaceButton>
        {/* A page with its own head has the drawn single button; the second one comes back when the photo is turned away. */}
        {(!head || wrong) && <FaceButton key="face-another" {...look} kind="second" testId="face-another" off={locked} onClick={openPicker}>{ANOTHER}</FaceButton>}
      </>
    );
  } else if (phase === 'refused' && refused.refusal) {
    const reason = refused.refusal.verdict;
    step = 'refused';
    content = (
      <>
        {offline}
        <FaceRule />
        <FaceRefusal verdict="none" words={frameWords(reason, true)} photoUrl={refused.refusal.url} canZoom tone={tone} showHelp={refused.refusals >= 2} />
        {coupleShown && <CoupleTick checked={couple} onChange={tickCouple} disabled={locked || disabled} tone={tone} />}
      </>
    );
    actions = (
      <>
        <FaceButton key="face-another" {...look} kind="primary" testId="face-another" off={disabled || locked} onClick={openPicker}>{ANOTHER}</FaceButton>
        {/* No face, cut or other people: moving and zooming can fix it (not far: it adds no detail). Back to the box, same photo. */}
        {(reason === 'none' || reason === 'cut' || reason === 'many') && <FaceButton key="face-move" {...look} kind="second" testId="face-move" off={locked} onClick={() => { refused.clear(); setPhase('move'); }}>Move the photo</FaceButton>}
      </>
    );
  } else if (phase === 'zoom' && zoom) {
    step = 'zoom';
    // Far but sharp: the photo beside the zoomed square; only the square is sent, only after the tap.
    content = (
      <>
        {offline}
        <div ref={zoomWrap}>
          <ZoomConfirm
            original={zoom.crop}
            zoomed={zoom.square}
            faces={couple ? 2 : 1}
            tone={tone}
            busy={opening}
            busyLabel={<>Checking your photo&hellip;</>}
            onUse={() => startCut(zoom.square)}
            onChooseAnother={openPicker}
          />
        </div>
      </>
    );
    actions = <FaceButton key="face-move" {...look} kind="second" testId="face-move" off={opening} onClick={moveAgain}>Move the photo</FaceButton>;
  } else if (phase === 'preview' && out?.state === 'cutting') {
    step = 'cutting';
    content = (
      <>
        {offline}
        {!head && newPhotoBox}
        <p role="status" data-testid="face-cutting" style={{ ...note, fontWeight: 700, textAlign: 'center' }}>{CUTTING}</p>
      </>
    );
    actions = (
      <>
        <FaceButton key="face-use" {...look} kind="primary" testId="face-use" off onClick={() => undefined}>Use this photo</FaceButton>
        <FaceButton key="face-another" {...look} kind="second" testId="face-another" off={locked} onClick={openPicker}>{ANOTHER}</FaceButton>
      </>
    );
  } else if (phase === 'preview' && out?.state === 'failed') {
    step = 'failed';
    content = (
      <>
        {offline}
        {!head && newPhotoBox}
        {!head && <div role="alert" data-testid="face-cut-failed">
          <p style={{ ...note, fontWeight: 700 }}>{CUT_FAILED}</p>
          <p style={note}>{CUT_FAILED_WHY}</p>
        </div>}
        {has && <p style={quiet}>{OLD_STAYS}</p>}
      </>
    );
    actions = (
      <>
        <FaceButton key="face-cut-again" {...look} kind="primary" testId="face-cut-again" off={locked} onClick={() => startCut(out.blob)}>Try again</FaceButton>
        <FaceButton key="face-another" {...look} kind="second" testId="face-another" off={locked} onClick={openPicker}>{ANOTHER}</FaceButton>
        {cutAttempts >= MAX_CUTS && <FaceButton key="face-as-is" {...look} kind="second" testId="face-as-is" off={locked} onClick={() => setOut((o) => (o ? { ...o, state: 'ready' } : o))}>{AS_IS}</FaceButton>}
        {/* The way out: the page's own Save, Skip and Back wait until this photo is dropped. */}
        {(has || !required) && <FaceButton key="face-cancel" {...look} kind="second" testId="face-cancel" off={locked} onClick={dropPhoto}>{has ? 'Keep my old photo' : 'Cancel'}</FaceButton>}
      </>
    );
  } else if (phase === 'preview' && out && chosen) {
    step = 'ready';
    content = (
      <>
        {offline}
        {!head && newPhotoBox}
        {!head && <p style={{ ...note, border: `1px solid ${line}`, borderRadius: 12, padding: '10px 12px', textAlign: 'center' }}>{PREVIEW}</p>}
        {failureLine}
        {offLine}
      </>
    );
    actions = (
      <>
        {signedOut
          ? <FaceButton key="face-sign-in" {...look} kind="primary" testId="face-sign-in" onClick={onSignIn}>Sign in</FaceButton>
          : <FaceButton key="face-use" {...look} kind="primary" testId="face-use" off={locked || Boolean(offWhy)} onClick={() => void use(chosen.blob, out.cut ? 'removed' : 'as-is')}>{saving ? <>Saving&hellip;</> : failure ? 'Try again' : 'Use this photo'}</FaceButton>}
        <FaceButton key="face-move" {...look} kind="second" testId="face-move" off={locked} onClick={moveAgain}>Move the photo</FaceButton>
        <FaceButton key="face-another" {...look} kind="second" testId="face-another" off={locked} onClick={openPicker}>{ANOTHER}</FaceButton>
        {/* The way out after a failure: the page's own Save, Skip and Back wait until this photo is dropped. */}
        {failure && <FaceButton key="face-cancel" {...look} kind="second" testId="face-cancel" off={locked} onClick={dropPhoto}>Cancel</FaceButton>}
      </>
    );
  } else {
    content = (
      <>
        {offline}
        {!head && <>{livePhoto}<FaceRule /><FaceExamples /></>}
        {wrongLine}
      </>
    );
    actions = <FaceButton key="face-pick" {...look} kind="primary" testId="face-pick" off={disabled || opening} onClick={openPicker}>{opening ? <>Checking your photo&hellip;</> : PICK}</FaceButton>;
  }

  const body = (
    <div data-testid="face-uploader" data-stage={stage} aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0, textAlign: 'left', fontSize: 15, lineHeight: '21px' }}>
      {head?.(step, step === 'start' ? liveImg('100%') || null : step === 'ready' ? newPhoto : null)}
      {content}
      <input ref={input} type="file" accept="image/*" hidden aria-label={PICK} data-testid="face-input" onChange={(e) => void onFile(e)} disabled={locked || limit || disabled} />
    </div>
  );
  if (frame) return <>{frame(body, actions)}</>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
      {body}
      {actions && <div data-testid="face-actions" style={{ display: 'grid', gap: 10 }}>{actions}</div>}
    </div>
  );
}
