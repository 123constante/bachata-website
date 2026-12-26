import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { PersonAvatar } from '@/components/account/profiles/PersonAvatar';
import { uploadToR2 } from '@/lib/uploadToR2';
import { UPLOAD_NETWORK_MESSAGE, uploadErrorMessage, validateImageFile } from '@/lib/upload-validation';
import { reportClientErrorLazy } from '@/lib/reportClientErrorLazy';
import { flags as featureFlags } from '@/lib/featureFlags';
import { checkFacePhoto, isFaceRefusal } from '@/lib/facePhoto';
import { frameFacePhoto, type FrameRefusal } from '@/lib/faceFrame';
import { FaceChecking, FaceExamples, FaceRefusal, FaceRule, frameWords } from '@/components/profile/FacePhotoParts';
import { useFaceRefusal } from '@/components/profile/useFaceRefusal';
import { ZoomConfirm } from '@/components/profile/ZoomConfirm';
import { ProfileStep, type StepProps } from './ProfileStep';
import { cutOutPerson, hasFace } from './cutout';
import { CutoutPreview, FaceGuide } from './PhotoCutoutPreview';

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
  // flags.facePhoto2 (brief face-photo2-s3) wins over flags.facePhoto: the photo is framed before cut-out and upload.
  const face2 = featureFlags.facePhoto2;
  const face = featureFlags.facePhoto || face2;
  const frame = useFaceRefusal<FrameRefusal>();
  // The zoomed square waiting for "Use this photo" (nothing uploads without the tap).
  const [zoom, setZoom] = useState<{ original: File; blob: Blob } | null>(null);
  const pickRef = useRef(0);
  // face-photo3: the photo being checked, shown beside what we check.
  const [checkingFile, setCheckingFile] = useState<File | null>(null);
  const [checking, setChecking] = useState(false);
  const { refusal, refusals, refuse, clear: clearRefusal } = useFaceRefusal();
  const [accepted, setAccepted] = useState(false);
  const lockRef = useRef(false);
  const mountedRef = useRef(true);
  const cutUrlRef = useRef<string | null>(null);
  cutUrlRef.current = cut?.url ?? null;

  useEffect(() => {
    if (!face) return undefined;
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (cutUrlRef.current) URL.revokeObjectURL(cutUrlRef.current);
    };
  }, [face]);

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
      const f = await hasFace(file);
      if (f === false) {
        setNoFace(true);
        // The server files any kind outside its list as 'error'; say so here (no 'warning' kind exists).
        reportClientErrorLazy(new Error('raffle_photo:no_face'), 'error');
        return;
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
    clearRefusal();
    let stage: 'validate' | 'upload' = 'validate';
    try {
      const check = validateImageFile(file);
      if (check.ok === false) throw new Error(check.message);
      const verdict = await checkFacePhoto(file);
      if (!mountedRef.current) return;
      setChecking(false);
      if (isFaceRefusal(verdict)) {
        refuse(verdict, file);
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

  // flags.facePhoto2: frame BEFORE cut-out and upload (faces 1). ok = the facePhoto path; refused =
  // no cut-out, no upload, old photo stays; zoom = only the zoomed square, and only after a tap.
  // With raffleCutout the cut-out of the zoomed square is the one confirm; no cut-out = ZoomConfirm.
  // Continue waits from the pick until the zoom is used or dropped; leaving ignores the answer.
  const pickFrame = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || lockRef.current) return;
    const mine = ++pickRef.current;
    const live = () => mountedRef.current && pickRef.current === mine;
    lockRef.current = true;
    setBusy(true);
    setChecking(true);
    setCheckingFile(file);
    setError(null);
    frame.clear();
    clearCut(); // a new pick replaces an earlier cut-out preview whatever its answer
    let stage: 'validate' | 'upload' = 'validate';
    try {
      const check = validateImageFile(file);
      if (check.ok === false) throw new Error(check.message);
      const r = await frameFacePhoto(file, { faces: 1 });
      if (!live()) return;
      setChecking(false);
      if (r.kind === 'refused') {
        frame.refuse(r.reason, file);
        return;
      }
      stage = 'upload';
      const zoomed = r.kind === 'zoom' ? r.blob : null;
      if (featureFlags.raffleCutout) {
        const png = await cutOutPerson(zoomed ? new File([zoomed], 'zoom.jpg', { type: zoomed.type || 'image/jpeg' }) : file);
        if (!live()) return;
        if (png) {
          clearCut();
          setCut({ blob: png, url: URL.createObjectURL(png) });
          return;
        }
      }
      if (zoomed) {
        clearCut();
        setZoom({ original: file, blob: zoomed });
        return;
      }
      const ext = file.name.split('.').pop();
      await upload(file, ext ?? 'jpg');
      if (live()) setAccepted(true);
    } catch (err: unknown) {
      if (live()) fail(stage, err);
    } finally {
      lockRef.current = false;
      if (mountedRef.current) {
        setChecking(false);
        setBusy(false);
      }
    }
  };
  const sendZoom = async () => {
    if (!zoom || lockRef.current) return;
    lockRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await upload(zoom.blob, 'jpg');
      if (!mountedRef.current) return;
      setZoom(null);
      setAccepted(true);
    } catch (err: unknown) {
      // Stays on the zoom step so "Use this photo" can be tapped again.
      if (mountedRef.current) fail('upload', err);
    } finally {
      lockRef.current = false;
      if (mountedRef.current) setBusy(false);
    }
  };
  const dropZoom = () => {
    if (lockRef.current) return;
    setError(null);
    setZoom(null);
    library.current?.click();
  };
  // The face2 cut-out preview stands in for the zoom confirm: Continue waits on it too.
  const waiting = !!zoom || (face2 && !!cut);

  // flags.facePhoto2 (specs 7-10): 48px see-through buttons with a 1px #777 border, radius 8, 15px regular.
  const btn = face2
    ? 'h-[48px] flex-1 rounded-[8px] border border-[#777777] bg-transparent px-[6px] text-[15px] font-normal leading-[normal] disabled:opacity-50'
    : 'min-h-[52px] flex-1 rounded-[16px] border-[1.5px] border-[rgba(247,236,217,.16)] text-[15px] font-bold disabled:opacity-50';
  const accept = 'image/jpeg,image/png,image/webp,image/gif,image/avif';
  const onPick = face2 ? pickFrame : face ? pickFace : pick;
  // Spec 9: the zoom screen shows only the zoom card, so the step's heading and Continue step aside.
  const zoomOnly = face2 && !!zoom;
  const body = (
    <>
      {face2 && zoom && (
        <ZoomConfirm original={zoom.original} zoomed={zoom.blob} faces={1} tone="dark" busy={busy} onUse={() => void sendZoom()} onChooseAnother={dropZoom} />
      )}
      {face && !zoom && <FaceRule v2={face2} />}
      {face && !zoom && (face2 ? !has : !accepted) && <FaceExamples v2={face2} />}
      {featureFlags.raffleCutout && cut && <CutoutPreview url={cut.url} busy={busy} onUse={useCut} onRetry={clearCut} />}
      {featureFlags.raffleCutout && !face2 && !cut && !has && !zoom && <FaceGuide />}
      {!(featureFlags.raffleCutout && cut) && !zoom && (
      <div className="flex justify-center">
        <PersonAvatar photoUrl={value || null} name={name} size={face2 ? 150 : 190} loading="eager" />
      </div>
      )}
      {!face && noFace && (
        <p role="alert" className="text-center text-[14px] font-semibold leading-[1.3] text-[#ff8a9d]">We could not see your face. Add a clear photo of your face.</p>
      )}

      {!zoom && (
      <div className="flex gap-[10px]">
        <button type="button" className={btn} disabled={busy} onClick={() => camera.current?.click()}>
          {has ? 'Retake photo' : 'Take a photo'}
        </button>
        <button type="button" className={btn} disabled={busy} onClick={() => library.current?.click()}>
          {has ? 'Choose another' : 'Choose from library'}
        </button>
      </div>
      )}
      <input ref={camera} type="file" accept={accept} capture="user" hidden data-testid="photo-camera" onChange={onPick} />
      <input ref={library} type="file" accept={accept} hidden data-testid="photo-library" onChange={onPick} />
      {face2 && checking && <FaceChecking photo={checkingFile} tone="dark" />}
      {face2 && frame.refusal && (
        <FaceRefusal verdict="none" words={frameWords(frame.refusal.verdict, false)} photoUrl={frame.refusal.url} canZoom={false} tone="dark" showHelp={frame.refusals >= 2} />
      )}
      {face && !face2 && refusal && (
        <FaceRefusal verdict={refusal.verdict} photoUrl={refusal.url} canZoom={false} tone="dark" showHelp={refusals >= 2} />
      )}
      {error && <p role="alert" className="text-[14px] font-semibold text-[#ff5470]">{error}</p>}
    </>
  );
  return (
    <ProfileStep
      chrome={chrome}
      heading="Add a photo of you"
      canContinue={has && !busy && !waiting}
      onContinue={onContinue}
      continueLabel={face && checking ? <>Checking your photo&hellip;</> : undefined}
      bare={zoomOnly}
    >
      {/* Specs 7-10: the photo block's text is rgb(245,245,245), not the raffle cream. */}
      {face2 ? <div style={{ display: 'contents', color: '#f5f5f5' }}>{body}</div> : body}
    </ProfileStep>
  );
}
