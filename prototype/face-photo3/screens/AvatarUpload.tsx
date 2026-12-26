import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { uploadToR2 } from '@/lib/uploadToR2';
import { buildSignInHref } from '@/lib/authRouting';
import { FaceUploader, faceSendError, type FaceStage } from './FaceUploader';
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
  const rootRef = useRef<HTMLDivElement>(null);
  const busyCb = useRef(onBusyChange);
  const waitCb = useRef(onZoomWaitChange);
  useLayoutEffect(() => {
    busyCb.current = onBusyChange;
    waitCb.current = onZoomWaitChange;
  });
  useLayoutEffect(() => { setTone(toneOf(rootRef.current)); }, []);

  const waiting = WAITING.includes(stage);
  const busy = waiting || stage === 'checking' || stage === 'saving';
  useEffect(() => { busyCb.current?.(busy); }, [busy]);
  useEffect(() => { waitCb.current?.(waiting); }, [waiting]);

  const send = async (photo: Blob) => {
    try {
      // No message on success: the picture in the frame is the proof (P580).
      onChange(await uploadToR2(photo as File, 'avatars', `${userId}-${Math.random()}.jpg`));
    } catch (err) {
      throw faceSendError(err);
    }
  };

  return (
    <div ref={rootRef} data-testid="face-photo-block">
      <FaceUploader
        value={value || null}
        send={send}
        tone={tone}
        required={required}
        allowCouple={allowCouple}
        disabled={disabled}
        onRemove={() => onChange('')}
        onStage={setStage}
        onSignIn={() => window.location.assign(buildSignInHref(window.location.pathname + window.location.search))}
        skin={circle ? POSTER_SKIN : undefined}
      />
    </div>
  );
};
