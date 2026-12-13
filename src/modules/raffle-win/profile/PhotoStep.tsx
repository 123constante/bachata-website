import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { PersonAvatar } from '@/components/account/profiles/PersonAvatar';
import { uploadToR2 } from '@/lib/uploadToR2';
import { UPLOAD_NETWORK_MESSAGE, uploadErrorMessage, validateImageFile } from '@/lib/upload-validation';
import { reportClientErrorLazy } from '@/lib/reportClientErrorLazy';
import { flags as featureFlags } from '@/lib/featureFlags';
import { checkFacePhoto } from '@/lib/facePhoto';
import { FaceExamples, FaceRefusal, FaceRule, type FaceRefusalVerdict } from '@/components/profile/FacePhotoParts';
import { ProfileStep, type StepProps } from './ProfileStep';
import { cutOutPerson, hasFace } from './cutout';
import { CutoutPreview, FaceGuide } from './PhotoCutoutPreview';

type Refusal = { verdict: FaceRefusalVerdict; url: string };

// Same upload path AvatarUpload uses (validateImageFile + uploadToR2 'avatars' bucket);
// AvatarUpload itself has one "Upload Photo" button, so it cannot carry the two
// prototype buttons. value is the photo URL ('' = none). The upload is the only
// side effect; saving the profile is W2b.
export function PhotoStep({ value, onChange, onContinue, chrome, userId, name = null }: StepProps<string> & { userId: string; name?: string | null }) {
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noFace, setNoFace] = useState(false);
  const has = value !== '';
  const [cut, setCut] = useState<{ blob: Blob; url: string } | null>(null);
  // flags.facePhoto only (face-photo s7): one-face check on the ORIGINAL file, before cut-out and upload.
  const face = featureFlags.facePhoto;
  const [checking, setChecking] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [refusals, setRefusals] = useState(0);
  const [accepted, setAccepted] = useState(false);
  const lockRef = useRef(false);
  const mountedRef = useRef(true);
  const refusedUrlRef = useRef<string | null>(null);
  const cutUrlRef = useRef<string | null>(null);
  cutUrlRef.current = cut?.url ?? null;

  useEffect(() => {
    if (!face) return undefined;
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (refusedUrlRef.current) URL.revokeObjectURL(refusedUrlRef.current);
      refusedUrlRef.current = null;
      if (cutUrlRef.current) URL.revokeObjectURL(cutUrlRef.current);
    };
  }, [face]);

  const showRefusal = (next: Refusal | null) => {
    if (refusedUrlRef.current) URL.revokeObjectURL(refusedUrlRef.current);
    refusedUrlRef.current = next?.url ?? null;
    setRefusal(next);
  };

  const upload = async (file: Blob, ext: string) => {
    onChange(await uploadToR2(file as File, 'avatars', `${userId}-${Math.random()}.${ext}`));
  };
  // P311: a failure is shown AND counted. The report is a fixed tag only --
  // never the raw message (it can echo a file type), a file name or the user id.
  const fail = (stage: 'validate' | 'upload' | 'cutout_upload', err: unknown) => {
    const message = uploadErrorMessage(err);
    setError(message);
    reportClientErrorLazy(new Error(`raffle_photo:${stage}:${message === UPLOAD_NETWORK_MESSAGE ? 'network' : 'failed'}`), 'error');
  };
  const clearCut = () => {
    if (cut) URL.revokeObjectURL(cut.url);
    setCut(null);
  };
  const useCut = async () => {
    if (!cut) return;
    setBusy(true);
    setError(null);
    try {
      await upload(cut.blob, 'png');
      clearCut();
      if (face) setAccepted(true);
    } catch (err: unknown) {
      fail('cutout_upload', err);
    } finally {
      setBusy(false);
    }
  };

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError(null);
    setNoFace(false);
    let stage: 'validate' | 'upload' = 'validate';
    try {
      const check = validateImageFile(file);
      if (check.ok === false) throw new Error(check.message);
      if (featureFlags.raffleWinnerRules) {
        const f = await hasFace(file);
        if (f === false) {
          setNoFace(true);
          // The server files any kind outside its list as 'error'; say so here (no 'warning' kind exists).
          reportClientErrorLazy(new Error('raffle_photo:no_face'), 'error');
          return;
        }
      }
      stage = 'upload';
      if (featureFlags.raffleCutout) {
        const png = await cutOutPerson(file);
        if (png) {
          clearCut();
          setCut({ blob: png, url: URL.createObjectURL(png) });
          return;
        }
      }
      const ext = file.name.split('.').pop();
      await upload(file, ext ?? 'jpg');
    } catch (err: unknown) {
      fail(stage, err);
    } finally {
      setBusy(false);
    }
  };

  // flags.facePhoto: replaces the hasFace check. A refused photo gets no cut-out and no upload;
  // the old photo stays. Leaving during the check ignores its answer.
  const pickFace = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || lockRef.current) return;
    lockRef.current = true;
    setBusy(true);
    setChecking(true);
    setError(null);
    showRefusal(null);
    let stage: 'validate' | 'upload' = 'validate';
    try {
      const check = validateImageFile(file);
      if (check.ok === false) throw new Error(check.message);
      const verdict = await checkFacePhoto(file);
      if (!mountedRef.current) return;
      setChecking(false);
      if (verdict !== 'ok' && verdict !== 'unchecked') {
        showRefusal({ verdict, url: URL.createObjectURL(file) });
        setRefusals((n) => n + 1);
        return;
      }
      stage = 'upload';
      if (featureFlags.raffleCutout) {
        const png = await cutOutPerson(file);
        if (!mountedRef.current) return;
        if (png) {
          clearCut();
          setCut({ blob: png, url: URL.createObjectURL(png) });
          return;
        }
      }
      const ext = file.name.split('.').pop();
      await upload(file, ext ?? 'jpg');
      if (mountedRef.current) setAccepted(true);
    } catch (err: unknown) {
      if (mountedRef.current) fail(stage, err);
    } finally {
      lockRef.current = false;
      if (mountedRef.current) {
        setChecking(false);
        setBusy(false);
      }
    }
  };

  const btn = 'min-h-[52px] flex-1 rounded-[16px] border-[1.5px] border-[rgba(247,236,217,.16)] text-[15px] font-bold disabled:opacity-50';
  const accept = 'image/jpeg,image/png,image/webp,image/gif,image/avif';
  const onPick = face ? pickFace : pick;
  return (
    <ProfileStep
      chrome={chrome}
      heading="Add a photo of you"
      canContinue={has && !busy}
      onContinue={onContinue}
      continueLabel={face && checking ? <>Checking your photo&hellip;</> : undefined}
    >
      {face && <FaceRule />}
      {face && !accepted && <FaceExamples />}
      {featureFlags.raffleCutout && cut && <CutoutPreview url={cut.url} busy={busy} onUse={useCut} onRetry={clearCut} />}
      {featureFlags.raffleCutout && !cut && !has && <FaceGuide />}
      {!(featureFlags.raffleCutout && cut) && (
      <div className="flex justify-center">
        <PersonAvatar photoUrl={value || null} name={name} size={190} loading="eager" />
      </div>
      )}
      {!face && featureFlags.raffleWinnerRules && noFace && (
        <p role="alert" className="text-center text-[14px] font-semibold leading-[1.3] text-[#ff8a9d]">We could not see your face. Add a clear photo of your face.</p>
      )}
      {featureFlags.raffleWinFixes && !featureFlags.raffleWinCopyV2 && (
        <div data-testid="photo-door-note" className="rounded-[13px] border border-[rgba(245,185,66,.35)] bg-[rgba(245,185,66,.1)] p-[10px] text-[13px] font-semibold">The door uses this photo to let you in. Your photo and first name are shown on the site as a winner.</div>
      )}
      <div className="flex gap-[10px]">
        <button type="button" className={btn} disabled={busy} onClick={() => camera.current?.click()}>
          {has ? 'Retake photo' : 'Take a photo'}
        </button>
        <button type="button" className={btn} disabled={busy} onClick={() => library.current?.click()}>
          {has ? 'Choose another' : 'Choose from library'}
        </button>
      </div>
      <input ref={camera} type="file" accept={accept} capture="user" hidden data-testid="photo-camera" onChange={onPick} />
      <input ref={library} type="file" accept={accept} hidden data-testid="photo-library" onChange={onPick} />
      {face && refusal && (
        <FaceRefusal verdict={refusal.verdict} photoUrl={refusal.url} canZoom={false} tone="dark" showHelp={refusals >= 2} />
      )}
      {error && <p role="alert" className="text-[14px] font-semibold text-[#ff5470]">{error}</p>}
    </ProfileStep>
  );
}
