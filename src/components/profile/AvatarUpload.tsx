import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getSupabase } from '@/integrations/supabase/getSupabase';
import { uploadToR2 } from '@/lib/uploadToR2';
import { buildSignInHref } from '@/lib/authRouting';
import { FaceSendError, FaceUploader, faceSendError, type FaceStage, type PhotoBackground } from './FaceUploader';
import { notePhotoBackground } from './oldPhotoSheetModel';
import type { FaceTone } from './FacePhotoParts';

interface AvatarUploadProps {
  value?: string | null;
  onChange: (url: string) => void;
  userId: string;
  /** Kept for the callers; the shared uploader shows a plain disc with no photo. */
  name?: string | null;
  /** Optional: told true while a photo is being moved, checked, confirmed or saved, false when it ends. */
  onBusyChange?: (busy: boolean) => void;
  /** Optional: told true only while the uploader waits for a tap (nothing uploading), false on every way out. */
  onZoomWaitChange?: (waiting: boolean) => void;
  /** Optional: no new photo can be picked (the caller is saving and will leave). */
  disabled?: boolean;
  /** After a "more than one person" refusal, offer "We are a couple act". */
  allowCouple?: boolean;
  /** Optional: the page cannot go on without a photo. */
  required?: boolean;
  /** The "Set up my profile" poster question: this same uploader, with the poster's own outline buttons (.spf .f). */
  circle?: boolean;
}

/** Dark when the text colour the block inherits is light (its callers do not say). */
function toneOf(el: HTMLElement | null): FaceTone {
  const m = el ? /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(el).color) : null;
  if (!m) return 'light';
  const [r, g, b] = [m[1], m[2], m[3]].map(Number);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 128 ? 'dark' : 'light';
}

/** Who is signed in now: their id, null for nobody, undefined when it cannot be read. */
async function signedInUser(): Promise<string | null | undefined> {
  try {
    const { data, error } = await (await getSupabase()).auth.getSession();
    return error ? undefined : data.session?.user.id ?? null;
  } catch {
    return undefined;
  }
}

const WAITING: FaceStage[] = ['move', 'zoom', 'preview'];
/** The poster question's buttons: the page's own outline box (setupProfile.css .f), words centred, no gap of its own. */
const POSTER_BUTTON = { justifyContent: 'center', textAlign: 'center', marginBottom: 0, fontWeight: 700 } as const;
const POSTER_SKIN = { primary: { className: 'f', style: POSTER_BUTTON }, second: { className: 'f ghost', style: { ...POSTER_BUTTON, fontWeight: 500, boxShadow: 'none' } } };

/**
 * face-photo3: the profile photo block is the shared uploader (./FaceUploader). This file
 * owns only what its pages need around it: the tone read from the page, where the accepted
 * photo goes (uploadToR2 'avatars', then onChange), Remove, and telling the page it is busy.
 */
export const AvatarUpload: React.FC<AvatarUploadProps> = ({
  value,
  onChange,
  userId,
  onBusyChange,
  onZoomWaitChange,
  disabled = false,
  allowCouple = false,
  required = false,
  circle = false,
}) => {
  const [tone, setTone] = useState<FaceTone>('light');
  const [stage, setStage] = useState<FaceStage>('idle');
  /** The last send failed and nothing has been picked or moved since. */
  const [failed, setFailed] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const busyCb = useRef(onBusyChange);
  const waitCb = useRef(onZoomWaitChange);
  const changeCb = useRef(onChange);
  const sending = useRef(false);
  const alive = useRef(true);
  /** The account this page was opened for. */
  const owner = useRef<Promise<string | null | undefined>>(Promise.resolve(undefined));
  useLayoutEffect(() => {
    changeCb.current = onChange;
    busyCb.current = onBusyChange;
    waitCb.current = onZoomWaitChange;
  });
  useLayoutEffect(() => { setTone(toneOf(rootRef.current)); }, []);

  const waiting = WAITING.includes(stage);
  // The poster question only: after a failed send its Continue and Back come back (nothing was saved).
  const busy = (waiting || stage === 'checking' || stage === 'saving') && !(circle && failed);
  const onStage = (next: FaceStage) => {
    setStage(next);
    if (next === 'idle' || next === 'move' || next === 'checking') setFailed(false);
  };
  /** Tells the page only when it changes, so every "busy" is followed by exactly one "not busy". */
  const told = useRef(false);
  const tellBusy = (now: boolean) => {
    if (told.current === now) return;
    told.current = now;
    busyCb.current?.(now);
  };
  useEffect(() => { tellBusy(busy); }, [busy]);
  useEffect(() => { waitCb.current?.(waiting); }, [waiting]);
  useEffect(() => { owner.current = signedInUser(); }, [userId]);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      waitCb.current?.(false);
      // An upload still running releases the page itself, after onChange (it must not save without the photo).
      if (!sending.current) tellBusy(false);
    };
  }, []);

  /** A photo picked by one account never goes to another, or to nobody. Cannot tell: the upload's own 401 decides. */
  const stillSameAccount = async (opened: string | null | undefined) => {
    const now = await signedInUser();
    if (now === null || (now && opened && now !== opened)) throw new FaceSendError('signed-out');
  };

  const send = async (photo: Blob, background: PhotoBackground) => {
    sending.current = true;
    setFailed(false);
    const opened = await owner.current;
    try {
      await stillSameAccount(opened);
      const url = await uploadToR2(photo, 'avatars', `${userId}-${Math.random()}.jpg`);
      await notePhotoBackground(url, background);
      await stillSameAccount(opened);
      // No message on success: the picture in the frame is the proof (P580).
      changeCb.current(url);
    } catch (err) {
      setFailed(true);
      throw faceSendError(err);
    } finally {
      sending.current = false;
      if (!alive.current) tellBusy(false);
    }
  };

  return (
    <div ref={rootRef} data-testid="face-photo-block">
      <FaceUploader
        key={userId} // another person's page starts empty
        value={value || null}
        send={send}
        tone={tone}
        required={required}
        allowCouple={allowCouple}
        disabled={disabled}
        onRemove={() => onChange('')}
        onStage={onStage}
        onSignIn={() => window.location.assign(buildSignInHref(window.location.pathname + window.location.search))}
        skin={circle ? POSTER_SKIN : undefined}
      />
    </div>
  );
};
