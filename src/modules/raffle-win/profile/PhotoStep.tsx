import { useEffect, useRef, useState } from 'react';
import { uploadToR2 } from '@/lib/uploadToR2';
import { UPLOAD_NETWORK_MESSAGE } from '@/lib/upload-validation';
import { buildSignInHref } from '@/lib/authRouting';
import { reportClientErrorLazy } from '@/lib/reportClientErrorLazy';
import { FaceUploader, faceSendError, type FaceStage, type PhotoBackground } from '@/components/profile/FaceUploader';
import { notePhotoBackground } from '@/components/profile/oldPhotoSheetModel';
import { ProfileStep, type StepProps } from './ProfileStep';

// face-photo3: the photo step is the shared uploader (components/profile/FaceUploader) inside
// the raffle page's own step chrome. This file owns only where the accepted photo goes
// (uploadToR2 'avatars', then onChange) and when Continue is on. value is the photo URL ('' = none).
// Saving the profile is the wizard's job, not this step's.
export function PhotoStep({ value, onChange, onContinue, chrome, userId }: StepProps<string> & { userId: string; name?: string | null }) {
  const [stage, setStage] = useState<FaceStage>('idle');
  const has = value !== '';
  // Back while a photo uploads: the late answer is ignored, so it never replaces a newer photo.
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => { live.current = false; };
  }, []);
  // P311: a failure is shown AND counted. The report is a fixed tag only --
  // never the raw message (it can echo a file type), a file name or the user id.
  const send = async (photo: Blob, background: PhotoBackground) => {
    try {
      const url = await uploadToR2(photo, 'avatars', `${userId}-${Math.random()}.jpg`);
      await notePhotoBackground(url, background); // never throws, 2.5 s at most
      if (live.current) onChange(url);
    } catch (err: unknown) {
      const failure = faceSendError(err);
      if (failure.kind === 'upload') {
        reportClientErrorLazy(new Error(`raffle_photo:upload:${failure.message === UPLOAD_NETWORK_MESSAGE ? 'network' : 'failed'}`), 'error');
      }
      throw failure;
    }
  };
  // While a photo is being moved, checked, confirmed or saved the step shows only the uploader:
  // its own buttons are the way on, so the heading and Continue step aside.
  const working = stage === 'move' || stage === 'checking' || stage === 'zoom' || stage === 'preview' || stage === 'saving';
  return (
    <ProfileStep chrome={chrome} heading="Add a photo of you" canContinue={has && !working} onContinue={onContinue} bare={working}>
      {/* The photo block's text is rgb(245,245,245), not the raffle cream. */}
      <div style={{ display: 'contents', color: '#f5f5f5' }}>
        <FaceUploader
          value={has ? value : null}
          send={send}
          tone="dark"
          required
          onStage={setStage}
          onSignIn={() => window.location.assign(buildSignInHref(window.location.pathname + window.location.search))}
        />
      </div>
    </ProfileStep>
  );
}
