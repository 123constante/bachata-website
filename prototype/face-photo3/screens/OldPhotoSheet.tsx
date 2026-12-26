import React, { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { MY_DANCER_SUMMARY_ROOT } from '@/lib/myPersona';
import { useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { flags } from '@/lib/featureFlags';
import { buildSignInHref } from '@/lib/authRouting';
import { frameFacePhoto, type FrameRefusal } from '@/lib/faceFrame';
import { uploadToR2 } from '@/lib/uploadToR2';
import { uploadErrorMessage, validateImageFile } from '@/lib/upload-validation';

import { FaceChecking, FaceRefusal, frameWords } from './FacePhotoParts';
import { useFaceRefusal } from './useFaceRefusal';
import { ZoomConfirm } from './ZoomConfirm';
import {
  fetchOldPhoto,
  liveSessionIs,
  markOldPhotoSheetSeen,
  oldPhotoSheetPathAllowed,
  oldPhotoSheetSeen,
  saveNewAvatar,
} from './oldPhotoSheetModel';

/**
 * "Time for a new photo" (flag facePhoto2, brief face-photo2-s5; specs 23-27). Signed-in
 * pages only (AppChrome lazy-loads it), once per visit, while an admin "not a portrait"
 * flag is on the photo still up. Reuses the face-photo2 frame check, ZoomConfirm and
 * upload: a refused photo never uploads; a zoom saves only the confirmed square.
 * Sizes are px, not rem: the public site's html font-size is ~13.5px on phones.
 */
type Phase = 'sheet' | 'checking' | 'zoom' | 'refused' | 'saving' | 'failed';
type Picked = { original: File; blob: Blob; ext: string; zoomed: boolean; faces: 1 | 2 };

const INK = '#f5f5f5';
const btn: React.CSSProperties = { display: 'block', width: '100%', height: 48, borderRadius: 8, fontSize: 15, boxSizing: 'border-box', cursor: 'pointer' };
const main = (off: boolean): React.CSSProperties => ({ ...btn, fontWeight: 700, padding: '1px 6px', border: 'none', background: INK, color: '#111111', opacity: off ? 0.45 : 1, cursor: off ? 'not-allowed' : 'pointer' });
const quiet = (off: boolean): React.CSSProperties => ({ ...btn, fontWeight: 400, padding: '0 14px', border: '1px solid #777777', background: 'transparent', color: INK, opacity: off ? 0.45 : 1, cursor: off ? 'not-allowed' : 'pointer' });
const text: React.CSSProperties = { margin: 0, fontSize: 15, lineHeight: '21px' };

export default function OldPhotoSheet({ userId }: { userId: string }) {
  const { pathname } = useLocation();
  const qc = useQueryClient();
  const allowed = oldPhotoSheetPathAllowed(pathname);
  const [oldUrl, setOldUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>('sheet');
  const [picked, setPicked] = useState<Picked | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);
  const refused = useFaceRefusal<FrameRefusal>();
  const inputRef = useRef<HTMLInputElement>(null);
  const pickRef = useRef(0);
  // face-photo3: signed out part-way. The sheet used to close without a word; now it says so.
  const [signedOut, setSignedOut] = useState(false);
  const mountedRef = useRef(true);
  const uploadedRef = useRef<{ blob: Blob; url: string } | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  // One look per visit, only on a page that is not itself a sign-in or photo screen.
  useEffect(() => {
    if (!flags.facePhoto2 || !allowed || open || oldPhotoSheetSeen(userId)) return;
    let cancelled = false;
    fetchOldPhoto().then(
      (url) => {
        if (cancelled || !url || oldPhotoSheetSeen(userId)) return;
        markOldPhotoSheetSeen(userId);
        setOldUrl(url);
        setOpen(true);
      },
      () => { /* no answer: no sheet this time */ },
    );
    return () => { cancelled = true; };
  }, [allowed, open, userId]);

  const busy = phase === 'checking' || phase === 'saving';
  const close = useCallback(() => {
    pickRef.current++; // any check still running is now stale
    refused.clear();
    setOpen(false);
  }, [refused.clear]); // eslint-disable-line react-hooks/exhaustive-deps

  // Escape closes like "Not now"; moving to a sign-in or photo screen closes it too.
  // Never while a check or save runs ("Not now" is off then too).
  useEffect(() => {
    if (!open || busy || !allowed) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, allowed, close]);

  // Left for a screen it must not cover: closed for this visit (set while rendering, the
  // React pattern for state that follows a prop). A check or save still running is only
  // hidden; it finishes, then closes.
  if (open && !busy && !allowed) setOpen(false);
  if (!flags.facePhoto2 || !open || !oldUrl || !allowed) return null;

  const save = async (p: Picked) => {
    const mine = pickRef.current;
    setPhase('saving');
    try {
      let url = uploadedRef.current?.blob === p.blob ? uploadedRef.current.url : null;
      if (!url) {
        url = await uploadToR2(p.blob, 'avatars', `${userId}-${Math.random()}.${p.ext}`);
        uploadedRef.current = { blob: p.blob, url };
      }
      // The save goes to whoever is signed in NOW. Another account or none: save nothing,
      // and never leave the sheet busy if it is still up.
      if (!(await liveSessionIs(userId))) {
        if (mountedRef.current) flushSync(() => { setPicked(null); setSignedOut(true); setPhase('sheet'); });
        return;
      }
      await saveNewAvatar(url);
      for (const k of [['my-dancer-edit'], ['profile-completion'], ['wizard-dancer'], [MY_DANCER_SUMMARY_ROOT]]) void qc.invalidateQueries({ queryKey: k });
      if (!mountedRef.current || pickRef.current !== mine) return;
      close(); // saved: closes, and the flag no longer matches the photo up
    } catch {
      if (!mountedRef.current || pickRef.current !== mine) return;
      setPhase('failed'); // the picked photo is kept for "Try again"
    }
  };

  const check = async (file: File | null) => {
    if (!file || busy) return;
    const mine = ++pickRef.current;
    const live = () => mountedRef.current && pickRef.current === mine;
    refused.clear();
    setPicked(null);
    setPickError(null);
    setSignedOut(false);
    setPhase('checking');
    try {
      const valid = validateImageFile(file);
      if (valid.ok === false) throw new Error(valid.message);
      const r = await frameFacePhoto(file, { faces: 1 });
      if (!live()) return;
      if (r.kind === 'refused') {
        refused.refuse(r.reason, file);
        setPhase('refused');
        return;
      }
      const ext = file.name.split('.').pop() || 'jpg';
      if (r.kind === 'zoom') {
        setPicked({ original: file, blob: r.blob, ext: 'jpg', zoomed: true, faces: 1 });
        setPhase('zoom');
        return;
      }
      const p: Picked = { original: file, blob: file, ext, zoomed: false, faces: 1 };
      setPicked(p);
      await save(p);
    } catch (error: unknown) {
      if (!live()) return;
      setPhase('sheet');
      // On the sheet itself: a toast would sit under this overlay.
      setPickError(uploadErrorMessage(error));
    }
  };

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    e.target.value = ''; // the same file again re-checks it
    void check(file);
  };
  const choose = () => {
    if (busy) return;
    if (phase === 'zoom') flushSync(() => { setPicked(null); setPhase('sheet'); });
    inputRef.current?.click();
  };

  const title = phase === 'zoom' ? null : <h3 id="old-photo-title" style={{ margin: 0, fontSize: 18, lineHeight: '21px', fontWeight: 700 }}>Time for a new photo</h3>;
  const oldPhoto = (
    <div style={{ display: 'flex', justifyContent: 'center' }}>
      <img data-testid="old-photo" src={oldUrl} alt="" style={{ display: 'block', width: 96, height: 96, borderRadius: '50%', objectFit: 'cover' }} />
    </div>
  );
  const why = <p style={text}>People can&rsquo;t recognise you in this one. Add a close photo of your face.</p>;
  const notNow = (
    <button type="button" data-testid="old-photo-not-now" disabled={busy} onClick={close} style={quiet(busy)}>
      Not now
    </button>
  );

  let body: React.ReactNode;
  if (phase === 'zoom' && picked) {
    body = (
      <ZoomConfirm
        original={picked.original}
        zoomed={picked.blob}
        faces={picked.faces}
        tone="dark"
        onUse={() => void save(picked)}
        onChooseAnother={choose}
      />
    );
  } else if (phase === 'saving' && picked?.zoomed) {
    body = (
      <ZoomConfirm original={picked.original} zoomed={picked.blob} faces={picked.faces} tone="dark" busy busyLabel={<>Saving your photo&hellip;</>} onUse={() => undefined} onChooseAnother={() => undefined} />
    );
  } else if (phase === 'refused' && refused.refusal) {
    body = (
      <>
        {title}
        <FaceRefusal verdict="none" words={frameWords(refused.refusal.verdict, false)} photoUrl={refused.refusal.url} canZoom={false} tone="dark" showHelp={refused.refusals >= 2} />
        <button type="button" onClick={choose} style={main(false)}>Choose another photo</button>
        {notNow}
      </>
    );
  } else {
    const failed = phase === 'failed';
    body = (
      <>
        {title}
        {oldPhoto}
        {why}
        {(failed || pickError) && (
          <p role="alert" data-testid="old-photo-error" style={{ ...text, fontWeight: 700, color: 'rgb(255, 122, 112)' }}>
            {failed ? <>That didn&rsquo;t save. Your old photo is still up.</> : pickError}
          </p>
        )}
        {signedOut && !failed && !pickError && phase === 'sheet' && (
          <p role="alert" data-testid="old-photo-signed-out" style={{ ...text, fontWeight: 700, color: 'rgb(255, 122, 112)' }}>
            You were signed out, so your new photo was not saved. Your old photo is still up.{' '}
            <a href={buildSignInHref(pathname)} data-testid="old-photo-sign-in" style={{ color: 'inherit', textDecoration: 'underline', display: 'inline-block', minHeight: 44, lineHeight: '44px' }}>Sign in</a>
          </p>
        )}
        {phase === 'checking' && <FaceChecking tone="dark" />}
        <button
          type="button"
          disabled={busy}
          onClick={failed && picked ? () => void save(picked) : choose}
          style={main(busy)}
        >
          {phase === 'checking' ? <>Checking your photo&hellip;</> : phase === 'saving' ? <>Saving your photo&hellip;</> : failed ? 'Try again' : 'Upload photo'}
        </button>
        {notNow}
      </>
    );
  }

  return (
    <div data-testid="old-photo-sheet" style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0, 0, 0, 0.65)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={phase === 'zoom' || (phase === 'saving' && picked?.zoomed) ? undefined : 'old-photo-title'}
        aria-label={phase === 'zoom' || (phase === 'saving' && picked?.zoomed) ? 'New photo' : undefined}
        aria-busy={busy}
        aria-live="polite"
        style={{
          width: '100%', maxWidth: 420, boxSizing: 'border-box', margin: '0 16px calc(16px + env(safe-area-inset-bottom))',
          maxHeight: 'calc(100dvh - 32px)', overflowY: 'auto',
          background: 'rgb(32, 32, 36)', color: INK, borderRadius: 18, padding: 16,
          display: 'flex', flexDirection: 'column', gap: 14, fontSize: 15, lineHeight: '21px',
        }}
      >
        {body}
        <input
          ref={inputRef}
          type="file"
          data-testid="old-photo-input"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          onChange={onPick}
          disabled={busy}
          hidden
        />
      </div>
    </div>
  );
}
