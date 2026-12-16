import React from 'react';
import type { FaceRefusalVerdict } from '@/lib/facePhoto';
import type { FrameRefusal } from '@/lib/faceFrame';
import { whatsAppWith } from '@/lib/auth-otp-routing';

/**
 * Face-photo presentational parts (brief face-photo-s2). Sizes are px, not rem:
 * the public site's html font-size is ~13.5px on phones.
 */
const FACE_RULE = 'Just you. Your whole face, looking at the camera.';

export type FaceTone = 'dark' | 'light';

const RED = '#e0453a';
const GREEN = '#2fa35c';
const HELP_URL = whatsAppWith('Hi! My photo was refused on Bachata Calendar and I think that is wrong.');

/** The words for a refused photo. canZoom: the screen offers zoom/drag to fit. */
function faceWords(verdict: FaceRefusalVerdict, canZoom: boolean): string {
  switch (verdict) {
    case 'none': return 'We can\u2019t see your face. Choose a clear photo of just you.';
    case 'many': return 'We found more than one person. Choose a photo of just you.';
    case 'small': return canZoom
      ? 'Your face is too small. Zoom in or choose a closer photo.'
      : 'Your face is too small. Choose a closer photo.';
    case 'cut': return canZoom
      ? 'Your whole face isn\u2019t in the picture. Drag to fit your face in, or choose another photo.'
      : 'Your whole face isn\u2019t in the picture. Choose another photo.';
  }
}

/** The words for a photo refused by frameFacePhoto (flag facePhoto2). */
export function frameWords(reason: FrameRefusal, canZoom: boolean): string {
  switch (reason) {
    case 'none': return 'We can\u2019t see a real face. Choose a clear photo of you.';
    case 'many': return faceWords('many', canZoom);
    case 'cut': return faceWords('cut', canZoom);
    case 'far': return 'You\u2019re too far away. Choose a closer photo.';
    case 'one-small': return 'One face is too small. Choose a closer photo of you both.';
    case 'too-many': return 'Only the two of you, please. Choose another photo.';
  }
}

export function FaceRule() {
  return <p data-testid="face-rule" style={{ fontSize: 15, lineHeight: '21px', fontWeight: 700, margin: 0 }}>{FACE_RULE}</p>;
}

/** A drawn person (not a real one): head, hair, eyes, smile, shoulders. */
function Person({ x, y, r, h }: { x: number; y: number; r: number; h: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#e8b48c" />
      <path d={'M' + (x - r) + ' ' + y + 'a' + r + ' ' + r + ' 0 0 1 ' + (2 * r) + ' 0q-' + r + ' -' + (r * .9) + ' -' + (2 * r) + ' 0z'} fill={h} />
      <circle cx={x - r * .35} cy={y + r * .05} r={r * .09} fill="#222" />
      <circle cx={x + r * .35} cy={y + r * .05} r={r * .09} fill="#222" />
      <path d={'M' + (x - r * .35) + ' ' + (y + r * .45) + 'q' + (r * .35) + ' ' + (r * .3) + ' ' + (r * .7) + ' 0'} stroke="#8a3b2a" strokeWidth={r * .09} fill="none" />
      <path d={'M' + (x - r * 1.7) + ' ' + (y + r * 3.4) + 'q0 -' + (r * 2.2) + ' ' + (r * 1.7) + ' -' + (r * 2.2) + 't' + (r * 1.7) + ' ' + (r * 2.2) + 'z'} fill="#3b6ea8" />
    </g>
  );
}

const thumb = (color: string, size: number, margin: string): React.CSSProperties => ({
  width: size, height: size, borderRadius: 10, overflow: 'hidden', margin, border: `3px solid ${color}`, boxSizing: 'border-box',
});

function Example({ caption, good, children }: { caption: string; good: boolean; children: React.ReactNode }) {
  return (
    <figure style={{ width: 70, margin: 0, fontSize: 12, lineHeight: '16.8px', textAlign: 'center' }}>
      <div style={thumb(good ? GREEN : RED, 62, '0 auto 3px')}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true" style={{ display: 'block' }}>
          <rect width="100" height="100" fill="#c9d6dd" />
          {children}
        </svg>
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

export function FaceExamples() {
  return (
    <div data-testid="face-examples" style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
      <Example caption="Yes" good><Person x={50} y={42} r={21} h="#3a2317" /></Example>
      <Example caption="Not a group" good={false}>
        <Person x={30} y={46} r={15} h="#3a2317" />
        <Person x={70} y={42} r={15} h="#111" />
      </Example>
      <Example caption="Not a view" good={false}>
        <circle cx="72" cy="28" r="11" fill="#f5b942" />
        <path d="M0 100L32 48l20 30 16-20 32 42z" fill="#4c7a5a" />
      </Example>
    </div>
  );
}

interface FaceRefusalProps {
  verdict: FaceRefusalVerdict;
  /** Object URL of the REFUSED file; the owner revokes it. */
  photoUrl: string | null;
  canZoom: boolean;
  tone: FaceTone;
  /** From the 2nd refusal on: the WhatsApp "Message us" link under the box. */
  showHelp: boolean;
  /** Replaces the verdict's words (e.g. frameWords). */
  words?: string;
}

export function FaceRefusal({ verdict, photoUrl, canZoom, tone, showHelp, words }: FaceRefusalProps) {
  return (
    <>
      <div
        role="alert"
        data-testid="face-refusal"
        style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 12, alignItems: 'center', border: `2px solid ${RED}`, borderRadius: 12, padding: 10 }}
      >
        <div style={thumb(RED, 74, '0')}>
          {photoUrl && <img src={photoUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
        </div>
        <p style={{ margin: 0, fontSize: 14, lineHeight: '19.6px', fontWeight: 700, color: tone === 'dark' ? '#ff7a6b' : '#b3261e' }}>
          {words ?? faceWords(verdict, canZoom)}
        </p>
      </div>
      {showHelp && (
        <a
          href={HELP_URL}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="face-help"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 44, padding: '8px 0', fontSize: 15, lineHeight: '21px', textDecoration: 'underline', color: 'inherit', textAlign: 'center' }}
        >
          Think this is wrong? Message us
        </a>
      )}
    </>
  );
}
