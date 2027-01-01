import { useEffect, useRef, useState } from 'react';
import { dropPhoneBack } from '../onboarding/usePhoneBack';
import { useLocation, useNavigate } from 'react-router-dom';
import { signUploadMessage } from '@/lib/uploadToR2';
import { buildSignInHref } from '@/lib/authRouting';
import { useAuth } from '@/hooks/useAuth';
import { FaceSendError, faceSendError, type FaceStage, type PhotoBackground } from '@/components/profile/FaceUploader';
import { notePhotoBackground } from '@/components/profile/oldPhotoSheetModel';
import { DancerApiError } from '../../api/errors';
import type { MyDancerEdit } from '../../api/types';
import { usePutMyDancerEdit } from '../../api/useMyDancerEdit';
import { countPhoto } from './photoCount';
import { PhotoFlowError, replacePhoto } from './photoFlow';
import { photoScreenDeps } from './photoScreenDeps';
import { usePhotoPage } from './usePhotoPage';

const sessionEnded = (cause: unknown): boolean =>
  (cause instanceof DancerApiError && cause.code === 'not_signed_in') || (cause instanceof Error && cause.message === signUploadMessage(401));

/**
 * How an accepted photo is saved, shared by the photo screen and sign-up step 8: upload + save to the person
 * who picked it, the error words, the photo counts, and "Sign in again" back to this same address.
 * onSaved(here): the photo is saved; here = false when the person left during Saving (never move them then).
 */
export const useFaceSend = (current: MyDancerEdit | undefined, onSaved: (here: boolean) => void) => {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { signOut } = useAuth();
  // The shared cache write: it also fires profile_strength_70 when this photo takes the person across 70 (review S5).
  const putProfile = usePutMyDancerEdit();
  const [stage, setStage] = useState<FaceStage>('idle');
  useEffect(() => {
    if (stage === 'refused' || stage === 'tomorrow') countPhoto('photo_refused', 'refused');
  }, [stage]);
  const page = usePhotoPage(stage, putProfile);

  const [signOutFailed, setSignOutFailed] = useState(false);
  // Sign out here first: while this browser still holds the dead session, /auth sends the person straight back.
  const signInAgain = async () => {
    setSignOutFailed(false);
    const outcome = await signOut().catch(() => 'failed' as const);
    if (outcome === 'failed') {
      setSignOutFailed(true);
      return;
    }
    // P776: sign-up's extra Back entry comes off first, so it cannot strand a copy of this page in history.
    dropPhoneBack(() => navigate(buildSignInHref(`${pathname}${search}`), { replace: true }));
  };

  // A photo already uploaded is not uploaded twice when only the save is tried again.
  const uploaded = useRef<{ blob: Blob; url: string } | null>(null);
  // A save that ends after the screen has gone must not redirect a second time.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  /**
   * Upload + save, then onSaved. A failure is thrown to the uploader, which keeps the photo for "Try again".
   * FaceUploader always passes `background`; it is optional so a page may type its own send prop without it.
   */
  const send = async (photo: Blob, background?: PhotoBackground) => {
    if (!current) throw new FaceSendError('save');
    page.claim(photo);
    if (uploaded.current?.blob !== photo) uploaded.current = null;
    const flow = photoScreenDeps.flow;
    const upload = async (blob: Blob) => {
      const url = await flow.upload(blob);
      if (background) await notePhotoBackground(url, background);
      return url;
    };
    try {
      const { profile } = await replacePhoto({ blob: photo, current, uploadedUrl: uploaded.current?.url ?? null }, { ...flow, upload });
      countPhoto('photo_saved', 'ok');
      putProfile(profile);
      onSaved(alive.current);
    } catch (err) {
      countPhoto('photo_saved', 'error');
      const stageFailed = err instanceof PhotoFlowError ? err.stage : 'upload';
      if (err instanceof PhotoFlowError && err.uploadedUrl) uploaded.current = { blob: photo, url: err.uploadedUrl };
      const cause = err instanceof PhotoFlowError ? err.cause : err;
      if (sessionEnded(cause)) throw new FaceSendError('signed-out');
      if (stageFailed === 'save') throw new FaceSendError('save', cause instanceof DancerApiError && cause.code !== 'unknown' ? cause.message : '');
      throw faceSendError(cause);
    }
  };

  return { send, stage, setStage, working: stage === 'checking' || stage === 'saving', signInAgain, signOutFailed, section: page.section };
};
