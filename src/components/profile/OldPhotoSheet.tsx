import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MY_DANCER_SUMMARY_ROOT } from '@/lib/myPersona';
import { useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { buildSignInHref } from '@/lib/authRouting';
import { uploadToR2 } from '@/lib/uploadToR2';

import { FaceSendError, FaceUploader, faceSendError, type FaceStage, type PhotoBackground } from './FaceUploader';
import {
  fetchOldPhoto,
  liveSessionIs,
  markOldPhotoSheetSeen,
  notePhotoBackground,
  oldPhotoSheetPathAllowed,
  oldPhotoSheetSeen,
  saveNewAvatar,
} from './oldPhotoSheetModel';

/**
 * "Time for a new photo". Signed-in pages only (AppChrome lazy-loads it),
 * once per visit, while an admin "not a portrait" flag is on the photo still up.
 * face-photo3: the photo part is the shared uploader (./FaceUploader); this file owns only
 * the sheet around it (title, opening words, "Not now") and where the new photo is saved.
 * Sizes are px, not rem: the public site's html font-size is ~13.5px on phones.
 */
const INK = '#f5f5f5';
const text: React.CSSProperties = { margin: 0, fontSize: 15, lineHeight: '21px' };

export default function OldPhotoSheet({ userId }: { userId: string }) {
  const { pathname, search } = useLocation();
  const qc = useQueryClient();
  const allowed = oldPhotoSheetPathAllowed(pathname);
  const [oldUrl, setOldUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<FaceStage>('idle');
  // A photo already uploaded is not uploaded twice when only the save is tried again.
  const uploadedRef = useRef<{ blob: Blob; url: string } | null>(null);

  // One look per visit, only on a page that is not itself a sign-in or photo screen.
  useEffect(() => {
    if (!allowed || open || oldPhotoSheetSeen(userId)) return;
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

  const busy = stage === 'checking' || stage === 'saving';
  const close = useCallback(() => setOpen(false), []);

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
  if (!open || !oldUrl || !allowed) return null;

  const send = async (photo: Blob, background: PhotoBackground) => {
    let url = uploadedRef.current?.blob === photo ? uploadedRef.current.url : null;
    if (!url) {
      try {
        url = await uploadToR2(photo as File, 'avatars', `${userId}-${Math.random()}.jpg`);
      } catch (err) {
        throw faceSendError(err);
      }
      uploadedRef.current = { blob: photo, url };
      await notePhotoBackground(url, background);
    }
    // The save goes to whoever is signed in NOW. Another account or none: save nothing.
    if (!(await liveSessionIs(userId))) throw new FaceSendError('signed-out');
    try {
      await saveNewAvatar(url);
    } catch {
      throw new FaceSendError('save');
    }
    for (const k of [['my-dancer-edit'], ['profile-completion'], ['wizard-dancer'], [MY_DANCER_SUMMARY_ROOT]]) void qc.invalidateQueries({ queryKey: k });
    close(); // saved: closes, and the flag no longer matches the photo up
  };

  // The sheet's own opening words show before a photo is picked and beside a refusal.
  const opening = stage === 'idle';
  const titled = opening || stage === 'refused' || stage === 'tomorrow';

  return (
    <div data-testid="old-photo-sheet" style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0, 0, 0, 0.65)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Time for a new photo"
        aria-busy={busy}
        style={{
          width: '100%', maxWidth: 420, boxSizing: 'border-box', margin: '0 16px calc(16px + env(safe-area-inset-bottom))',
          maxHeight: 'calc(100dvh - 32px)', overflowY: 'auto',
          background: 'rgb(32, 32, 36)', color: INK, borderRadius: 18, padding: 16,
          display: 'flex', flexDirection: 'column', gap: 14, fontSize: 15, lineHeight: '21px',
        }}
      >
        {titled && <h2 id="old-photo-title" style={{ margin: 0, fontSize: 20, lineHeight: '26px', fontWeight: 700 }}>Time for a new photo</h2>}
        {opening && <p style={text}>People can&rsquo;t recognise you in this one. Add a close photo of your face.</p>}
        <FaceUploader value={oldUrl} send={send} tone="dark" onStage={setStage} onSignIn={() => window.location.assign(buildSignInHref(pathname + search))} />
        <button
          type="button"
          data-testid="old-photo-not-now"
          disabled={busy}
          onClick={close}
          style={{ display: 'block', width: '100%', height: 48, minHeight: 48, flex: 'none', borderRadius: 8, fontSize: 15, boxSizing: 'border-box', fontWeight: 400, padding: '0 14px', border: '1px solid #777777', background: 'transparent', color: INK, opacity: busy ? 0.45 : 1, cursor: busy ? 'not-allowed' : 'pointer' }}
        >
          Not now
        </button>
      </div>
    </div>
  );
}
