import React from 'react';
import type { FaceRefusalVerdict } from '@/lib/facePhoto';
import type { FrameRefusal } from '@/lib/faceFrame';
import { whatsAppWith } from '@/lib/auth-otp-routing';

/**
 * Face-photo presentational parts (brief face-photo-s2). Sizes are px, not rem:
 * the public site's html font-size is ~13.5px on phones.
 */
const FACE_RULE = 'Just you. Your whole face, looking at the camera.';
const FACE_RULE_2 = 'Just you. A close photo of your face.';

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
export function frameWords(reason: FrameRefusal | 'turned' | 'drawn', canZoom: boolean): string {
  switch (reason) {
    case 'none': return 'We can\u2019t see a real face. Choose a clear photo of you.';
    case 'many': return faceWords('many', canZoom);
    case 'cut': return faceWords('cut', canZoom);
    case 'turned': return 'Look at the camera. Choose a photo facing forward.';
    case 'drawn': return 'Use a real photo of you, not a drawing or AI picture.';
    case 'far': return 'You\u2019re too far away. Choose a closer photo.';
    case 'one-small': return 'One face is too small. Choose a closer photo of you both.';
    case 'too-many': return 'Only the two of you, please. Choose another photo.';
  }
}

/** v2: the flags.facePhoto2 words. */
export function FaceRule({ v2 = false }: { v2?: boolean }) {
  return <p data-testid="face-rule" style={{ fontSize: 15, lineHeight: '21px', fontWeight: 700, margin: 0 }}>{v2 ? FACE_RULE_2 : FACE_RULE}</p>;
}

/** A drawn person (not a real one): head, hair, eyes, smile, shoulders. */
function Person({ x, y, r, h, s = '#3b6ea8' }: { x: number; y: number; r: number; h: string; s?: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#e8b48c" />
      <path d={'M' + (x - r) + ' ' + y + 'a' + r + ' ' + r + ' 0 0 1 ' + (2 * r) + ' 0q-' + r + ' -' + (r * .9) + ' -' + (2 * r) + ' 0z'} fill={h} />
      <circle cx={x - r * .35} cy={y + r * .05} r={r * .09} fill="#222" />
      <circle cx={x + r * .35} cy={y + r * .05} r={r * .09} fill="#222" />
      <path d={'M' + (x - r * .35) + ' ' + (y + r * .45) + 'q' + (r * .35) + ' ' + (r * .3) + ' ' + (r * .7) + ' 0'} stroke="#8a3b2a" strokeWidth={r * .09} fill="none" />
      <path d={'M' + (x - r * 1.7) + ' ' + (y + r * 3.4) + 'q0 -' + (r * 2.2) + ' ' + (r * 1.7) + ' -' + (r * 2.2) + 't' + (r * 1.7) + ' ' + (r * 2.2) + 'z'} fill={s} />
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

/** flags.facePhoto2 (specs 11, 19): four 62px tiles, captions 12/17, row space-between. */
function Example2({ caption, good, children }: { caption: string; good: boolean; children: React.ReactNode }) {
  return (
    <figure style={{ margin: 0, fontSize: 12, lineHeight: '17px', textAlign: 'center', whiteSpace: 'nowrap' }}>
      <div style={thumb(good ? GREEN : RED, 62, '0 auto')}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true" style={{ display: 'block' }}>
          <rect width="100" height="100" fill="#c9d6dd" />
          {children}
        </svg>
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function FaceExamples2() {
  return (
    <div data-testid="face-examples" style={{ display: 'flex', gap: 6, justifyContent: 'space-between' }}>
      <Example2 caption="Yes" good><Person x={50} y={44} r={23} h="#3a2317" /></Example2>
      <Example2 caption="Too far" good={false}><Person x={50} y={38} r={9} h="#3a2317" /></Example2>
      <Example2 caption="Not a group" good={false}>
        <Person x={30} y={44} r={15} h="#3a2317" />
        <Person x={70} y={42} r={15} h="#111" s="#c2378c" />
      </Example2>
      <Example2 caption="Not a drawing" good={false}>
        <circle cx="50" cy="52" r="30" fill="#f5c9a8" stroke="#000" strokeWidth="3" />
        <circle cx="39" cy="48" r="9" fill="#fff" stroke="#000" strokeWidth="2" />
        <circle cx="61" cy="48" r="9" fill="#fff" stroke="#000" strokeWidth="2" />
        <circle cx="39" cy="49" r="5" />
        <circle cx="61" cy="49" r="5" />
        <path d="M38 66q12 10 24 0" fill="none" stroke="#000" strokeWidth="3" />
        <path d="M18 46q6 -34 34 -30t30 30q-30 -18 -64 0z" fill="#c2378c" stroke="#000" strokeWidth="3" />
      </Example2>
    </div>
  );
}

/** v2: the flags.facePhoto2 examples. */
export function FaceExamples({ v2 = false }: { v2?: boolean }) {
  if (v2) return <FaceExamples2 />;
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
      {words !== undefined ? (
        // flags.facePhoto2 (specs 14, 19, 21, 22): no box, no red words; the photo carries the red.
        <div role="alert" data-testid="face-refusal" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div style={{ ...thumb(RED, 102, '0'), flexShrink: 0 }}>
            {photoUrl && <img src={photoUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
          </div>
          <p style={{ margin: 0, fontSize: 15, lineHeight: '21px', fontWeight: 400 }}>{words}</p>
        </div>
      ) : (
      <div
        role="alert"
        data-testid="face-refusal"
        style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 12, alignItems: 'center', border: `2px solid ${RED}`, borderRadius: 12, padding: 10 }}
      >
        <div style={thumb(RED, 74, '0')}>
          {photoUrl && <img src={photoUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
        </div>
        <p style={{ margin: 0, fontSize: 14, lineHeight: '19.6px', fontWeight: 700, color: tone === 'dark' ? '#ff7a6b' : '#b3261e' }}>
          {faceWords(verdict, canZoom)}
        </p>
      </div>
      )}
      {showHelp && (
        <a
          href={HELP_URL}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="face-help"
          style={words !== undefined
            ? { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 44, padding: '8px 0', fontSize: 13, lineHeight: '21px', color: 'inherit', textAlign: 'center', textDecoration: 'none' }
            : { display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 44, padding: '8px 0', fontSize: 15, lineHeight: '21px', textDecoration: 'underline', color: 'inherit', textAlign: 'center' }}
        >
          {words !== undefined ? <>Think this is wrong?&nbsp;<span style={{ textDecoration: 'underline' }}>Message us</span></> : 'Think this is wrong? Message us'}
        </a>
      )}
    </>
  );
}

/** flags.facePhoto2 (specs 19, 21, 22): "We are a couple act", a real checkbox. */
export function CoupleTick({ checked, onChange, disabled = false, tone }: { checked: boolean; onChange(checked: boolean): void; disabled?: boolean; tone: FaceTone }) {
  return (
    <label
      data-testid="couple-tick"
      style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, fontSize: 15, lineHeight: '21px', fontWeight: 700, cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.6 : 1 }}
    >
      <input type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden="true"
        className={'flex items-center justify-center peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 ' + (tone === 'dark' ? 'peer-focus-visible:ring-white peer-focus-visible:ring-offset-black' : 'peer-focus-visible:ring-black')}
        style={{ width: 26, height: 26, flexShrink: 0, boxSizing: 'border-box', borderRadius: 5, border: `2px solid ${checked ? GREEN : '#999'}`, background: checked ? GREEN : 'transparent' }}
      >
        {checked && (
          <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="#fff" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        )}
      </span>
      We are a couple act
    </label>
  );
}
