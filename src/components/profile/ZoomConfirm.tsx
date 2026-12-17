import React, { useEffect, useRef } from 'react';
import type { FaceTone } from '@/components/profile/FacePhotoParts';

/**
 * "We zoomed in on your face" (flag facePhoto2, brief face-photo2-s1; specs 2, 9, 13,
 * 17, 20, 25). The original beside the zoomed square, then use it or choose another.
 * Nothing uploads here; the surrounding card or sheet belongs to the caller.
 * Sizes are px, not rem: the public site's html font-size is ~13.5px on phones.
 */
interface ZoomConfirmProps {
  original: Blob;
  zoomed: Blob;
  faces: 1 | 2;
  tone: FaceTone;
  busy?: boolean;
  /** Words on the main button while busy (e.g. "Saving your photo"). */
  busyLabel?: React.ReactNode;
  onUse(): void;
  onChooseAnother(): void;
  /** Sign-up poster look (flags.dancerSignupPoster): poster ink, red pill and cream buttons. Off = as before. */
  poster?: boolean;
}

/** Shows the blob in the img through an object URL, revoked when the blob changes or on
 * unmount. Set on the element, not in state: no render per URL, and StrictMode's extra
 * effect run makes a fresh URL after revoking the first. */
function useBlobSrc(blob: Blob) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const u = URL.createObjectURL(blob);
    if (ref.current) ref.current.src = u;
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return ref;
}

const caption: React.CSSProperties = { margin: 0, fontSize: 12, lineHeight: '17px', textAlign: 'center' };

export function ZoomConfirm({ original, zoomed, faces, tone, busy = false, busyLabel, onUse, onChooseAnother, poster = false }: ZoomConfirmProps) {
  const originalRef = useBlobSrc(original);
  const zoomedRef = useBlobSrc(zoomed);
  const ink = poster ? '#151311' : tone === 'dark' ? '#f5f5f5' : '#17141a';
  const button: React.CSSProperties = {
    display: 'block', width: '100%', height: 48, borderRadius: 8, fontSize: 15, boxSizing: 'border-box',
    cursor: busy ? 'not-allowed' : 'pointer', opacity: busy ? 0.6 : 1,
  };
  return (
    <div data-testid="zoom-confirm" style={{ display: 'flex', flexDirection: 'column', gap: 14, color: ink }}>
      <h3 style={{ margin: 0, fontSize: 18, lineHeight: '21px', fontWeight: 700, letterSpacing: 'normal' }}>
        {faces === 2 ? 'We zoomed in on your faces' : 'We zoomed in on your face'}
      </h3>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'center' }}>
        <figure style={{ width: 90, margin: 0, flexShrink: 0 }}>
          <img ref={originalRef} data-testid="zoom-original" alt="" style={{ display: 'block', width: 90, height: 90, borderRadius: 10, objectFit: 'cover' }} />
          <figcaption style={caption}>Your photo</figcaption>
        </figure>
        <span aria-hidden="true" style={{ fontSize: 15, lineHeight: '21px' }}>&rarr;</span>
        <figure style={{ width: 150, minWidth: 0, margin: 0 }}>
          <img ref={zoomedRef} data-testid="zoom-zoomed" alt="" style={{ display: 'block', width: '100%', height: 150, borderRadius: '50%', objectFit: 'cover' }} />
          <figcaption style={caption}>Your profile</figcaption>
        </figure>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={onUse}
        style={poster
          ? { ...button, height: 54, borderRadius: 999, fontSize: 17, fontWeight: 800, padding: '1px 6px', border: '2px solid #151311', background: '#e23a24', color: '#ffffff', boxShadow: '3px 3px 0 #151311' }
          : { ...button, fontWeight: 700, padding: '1px 6px', border: 'none', background: ink, color: tone === 'dark' ? '#111111' : '#ffffff' }}
      >
        {busy && busyLabel ? busyLabel : 'Use this photo'}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={onChooseAnother}
        style={poster
          ? { ...button, height: 56, borderRadius: 14, fontSize: 17, fontWeight: 600, padding: '0 14px', border: '2px solid #151311', background: '#fffaf0', color: ink, boxShadow: '3px 3px 0 #151311' }
          : { ...button, fontWeight: 400, padding: '0 14px', border: '1px solid #777777', background: 'transparent', color: ink }}
      >
        Choose another photo
      </button>
    </div>
  );
}
