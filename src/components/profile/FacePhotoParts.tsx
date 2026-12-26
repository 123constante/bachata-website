import React from 'react';
import type { FaceRefusalVerdict } from '@/lib/facePhoto';
import type { FrameRefusal } from '@/lib/faceFrame';
import { whatsAppWith } from '@/lib/auth-otp-routing';

/**
 * Face-photo presentational parts (brief face-photo-s2). Sizes are px, not rem:
 * the public site's html font-size is ~13.5px on phones.
 * face-photo3: the rule now says "looking at the camera" and "a real photo"; five examples;
 * a refusal says what is wrong, what to do and that nothing was saved; FaceChecking is new.
 */
const FACE_RULE = 'Just you. A close photo of your face.';
const FACE_RULE_TURN = 'Just you. A close photo of your face, looking at the camera.';
const FACE_RULE_REAL = 'A real photo: no drawings, no AI pictures.';
const NOT_SAVED = 'This photo was not saved.';
/** What the check looks at, in the order it runs (browser rules first, then the real-photo check). */
const CHECKS_ONE = ['Just you', 'Your face, close and looking at the camera', 'A real photo'];
const CHECKS_TWO = ['Only the two of you', 'Both faces close enough to see', 'A real photo'];
const CHECK_FOOT = 'This takes a few seconds. Nothing is saved yet.';

export type FaceTone = 'dark' | 'light';

const RED = '#e0453a';
const GREEN = '#2fa35c';
const HELP_URL = whatsAppWith('Hi! My photo was refused on Bachata Calendar and I think that is wrong.');

/** The words shared with the frame check. canZoom: the screen offers zoom/drag to fit. */
function faceWords(verdict: 'many' | 'cut', canZoom: boolean): string {
  switch (verdict) {
    case 'many': return 'We found more than one person. Choose a photo of just you.';
    case 'cut': return canZoom
      ? 'Your whole face isn\u2019t in the picture. Drag to fit your face in, or choose another photo.'
      : 'Your whole face isn\u2019t in the picture. Choose another photo.';
  }
}

/** The words for a photo refused by frameFacePhoto. The first sentence says what is wrong, the rest what to do. */
export function frameWords(reason: FrameRefusal, canZoom: boolean): string {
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

/** v2: still passed by the screens not moved to the shared uploader yet; it changes nothing. */
type PartProps = { shared?: boolean; v2?: boolean };

/** shared: the shared uploader's rule. Left out: the words of the screens not moved to it yet. */
export function FaceRule({ shared = false }: PartProps) {
  if (!shared) return <p data-testid="face-rule" style={{ fontSize: 15, lineHeight: '21px', fontWeight: 700, margin: 0 }}>{FACE_RULE}</p>;
  return (
    <div data-testid="face-rule">
      <p style={{ fontSize: 15, lineHeight: '21px', fontWeight: 700, margin: 0 }}>{FACE_RULE_TURN}</p>
      <p style={{ fontSize: 13, lineHeight: '18px', fontWeight: 400, margin: '2px 0 0', opacity: 0.8 }}>{FACE_RULE_REAL}</p>
    </div>
  );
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

/** The same drawn person seen from the side: hair behind, one eye, a nose. */
function SidePerson({ x, y, r, h, s = '#3b6ea8' }: { x: number; y: number; r: number; h: string; s?: string }) {
  return (
    <g>
      <path d={'M' + (x - r * 1.7) + ' ' + (y + r * 3.4) + 'q0 -' + (r * 2.2) + ' ' + (r * 1.7) + ' -' + (r * 2.2) + 't' + (r * 1.7) + ' ' + (r * 2.2) + 'z'} fill={s} />
      <circle cx={x + r * .25} cy={y - r * .1} r={r} fill={h} />
      <circle cx={x - r * .2} cy={y + r * .12} r={r * .82} fill="#e8b48c" />
      <circle cx={x - r} cy={y + r * .22} r={r * .2} fill="#e8b48c" />
      <circle cx={x - r * .62} cy={y} r={r * .09} fill="#222" />
      <path d={'M' + (x - r * .9) + ' ' + (y + r * .58) + 'h' + (r * .35)} stroke="#8a3b2a" strokeWidth={r * .09} fill="none" />
    </g>
  );
}

const thumb = (color: string, size: number, margin: string): React.CSSProperties => ({
  width: size, height: size, borderRadius: 10, overflow: 'hidden', margin, border: `3px solid ${color}`, boxSizing: 'border-box',
});

/** A tick or a cross for inside an svg, so colour is never the only sign. */
function Mark({ good }: { good: boolean }) {
  return (
    <g>
      <circle cx="82" cy="18" r="13" fill={good ? GREEN : RED} />
      <path d={good ? 'M75 18l5 5 9 -10' : 'M76 12l12 12M88 12l-12 12'} fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/** Specs 11, 19: four 62px tiles, captions 12/17, row space-between. */
function Example({ caption, good, children }: { caption: string; good: boolean; children: React.ReactNode }) {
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

/** face-photo3: five tiles share the row and shrink with it (62px at most), so nothing spills at 320 wide. */
function CheckedExample({ caption, good, children }: { caption: string; good: boolean; children: React.ReactNode }) {
  return (
    <figure style={{ flex: '1 1 0', minWidth: 0, maxWidth: 62, margin: 0, fontSize: 11, lineHeight: '14px', textAlign: 'center' }}>
      <div style={{ width: '100%', aspectRatio: '1 / 1', borderRadius: 10, overflow: 'hidden', border: `3px solid ${good ? GREEN : RED}`, boxSizing: 'border-box' }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true" style={{ display: 'block' }}>
          <rect width="100" height="100" fill="#c9d6dd" />
          {children}
          <Mark good={good} />
        </svg>
      </div>
      <figcaption style={{ marginTop: 3 }}>{caption}</figcaption>
    </figure>
  );
}

/** shared: the shared uploader's five (it also turns away a head looking to the side). Left out: the four of the screens not moved to it yet. */
export function FaceExamples({ shared = false }: PartProps) {
  if (!shared) return (
    <div data-testid="face-examples" style={{ display: 'flex', gap: 6, justifyContent: 'space-between' }}>
      <Example caption="Yes" good><Person x={50} y={44} r={23} h="#3a2317" /></Example>
      <Example caption="Too far" good={false}><Person x={50} y={38} r={9} h="#3a2317" /></Example>
      <Example caption="Not a group" good={false}>
        <Person x={30} y={44} r={15} h="#3a2317" />
        <Person x={70} y={42} r={15} h="#111" s="#c2378c" />
      </Example>
      <Example caption="Not a drawing" good={false}>
        <circle cx="50" cy="52" r="30" fill="#f5c9a8" stroke="#000" strokeWidth="3" />
        <circle cx="39" cy="48" r="9" fill="#fff" stroke="#000" strokeWidth="2" />
        <circle cx="61" cy="48" r="9" fill="#fff" stroke="#000" strokeWidth="2" />
        <circle cx="39" cy="49" r="5" />
        <circle cx="61" cy="49" r="5" />
        <path d="M38 66q12 10 24 0" fill="none" stroke="#000" strokeWidth="3" />
        <path d="M18 46q6 -34 34 -30t30 30q-30 -18 -64 0z" fill="#c2378c" stroke="#000" strokeWidth="3" />
      </Example>
    </div>
  );
  return (
    <div data-testid="face-examples" style={{ display: 'flex', gap: 6, justifyContent: 'space-between', alignItems: 'flex-start' }}>
      <CheckedExample caption="Like this" good><Person x={50} y={46} r={24} h="#3a2317" /></CheckedExample>
      <CheckedExample caption="Too far" good={false}><Person x={50} y={40} r={9} h="#3a2317" /></CheckedExample>
      <CheckedExample caption="Turned away" good={false}><SidePerson x={52} y={46} r={24} h="#3a2317" /></CheckedExample>
      <CheckedExample caption="A group" good={false}>
        <Person x={30} y={48} r={15} h="#3a2317" />
        <Person x={68} y={46} r={15} h="#111" s="#c2378c" />
      </CheckedExample>
      <CheckedExample caption="Drawing or AI" good={false}>
        <circle cx="50" cy="54" r="30" fill="#f5c9a8" stroke="#000" strokeWidth="3" />
        <circle cx="39" cy="50" r="9" fill="#fff" stroke="#000" strokeWidth="2" />
        <circle cx="61" cy="50" r="9" fill="#fff" stroke="#000" strokeWidth="2" />
        <circle cx="39" cy="51" r="5" />
        <circle cx="61" cy="51" r="5" />
        <path d="M38 68q12 10 24 0" fill="none" stroke="#000" strokeWidth="3" />
        <path d="M18 48q6 -34 34 -30t30 30q-30 -18 -64 0z" fill="#c2378c" stroke="#000" strokeWidth="3" />
      </CheckedExample>
    </div>
  );
}

/**
 * face-photo3: shown while a photo is checked. It says what we look at, so a
 * wait of up to 8 seconds is never a blank. photo: the picked file, when the screen does not show it itself.
 */
export function FaceChecking({ photo = null, couple = false, tone }: { photo?: Blob | null; couple?: boolean; tone: FaceTone }) {
  // Set on the element, not in state (as in ZoomConfirm): no render per URL.
  const img = React.useRef<HTMLImageElement>(null);
  React.useEffect(() => {
    if (!photo) return undefined;
    const made = URL.createObjectURL(photo);
    if (img.current) img.current.src = made;
    return () => URL.revokeObjectURL(made);
  }, [photo]);
  const line = tone === 'dark' ? 'rgba(255, 255, 255, 0.22)' : 'rgba(0, 0, 0, 0.16)';
  return (
    <div role="status" data-testid="face-checking" style={{ display: 'flex', gap: 12, alignItems: 'center', border: `1px solid ${line}`, borderRadius: 12, padding: 10, textAlign: 'left' }}>
      {photo && (
        <div style={{ ...thumb('#999999', 72, '0'), flexShrink: 0 }}>
          <img ref={img} alt="" loading="eager" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        </div>
      )}
      <div style={{ minWidth: 0, flex: 1 }}>
        <p style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0, fontSize: 15, lineHeight: '21px', fontWeight: 700 }}>
          <svg className="animate-spin motion-reduce:animate-none" viewBox="0 0 24 24" width={16} height={16} fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
            <path d="M21 12a9 9 0 0 0 -9 -9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          </svg>
          Checking your photo&hellip;
        </p>
        <ul style={{ listStyle: 'none', margin: '4px 0 0', padding: 0, fontSize: 13, lineHeight: '18px' }}>
          {(couple ? CHECKS_TWO : CHECKS_ONE).map((words) => (
            <li key={words} style={{ display: 'flex', gap: 8 }}><span aria-hidden="true" style={{ flexShrink: 0, width: 16, textAlign: 'center' }}>&bull;</span>{words}</li>
          ))}
        </ul>
        <p style={{ margin: '4px 0 0', fontSize: 12, lineHeight: '17px', opacity: 0.75 }}>{CHECK_FOOT}</p>
      </div>
    </div>
  );
}

interface FaceRefusalProps {
  verdict: FaceRefusalVerdict;
  /** Object URL of the REFUSED file; the owner revokes it. */
  photoUrl: string | null;
  canZoom: boolean;
  tone: FaceTone;
  /** From the 2nd refusal on: the WhatsApp "Message us" link under the words. */
  showHelp: boolean;
  /** The refusal's words (frameWords). verdict, canZoom and tone are still passed by callers. */
  words: string;
  /** In the shared uploader: what is wrong in bold, then what to do, then that nothing was saved. */
  shared?: boolean;
}

export function FaceRefusal({ photoUrl, showHelp, words, shared = false }: FaceRefusalProps) {
  // face-photo3: the first sentence is what is wrong (bold), the rest is what to do.
  const cut = words.indexOf('. ');
  const wrong = cut < 0 ? words : words.slice(0, cut + 1);
  const todo = cut < 0 ? '' : words.slice(cut + 2);
  return (
    <>
      {/* Specs 14, 19, 21, 22: no box, no red words; the photo carries the red. */}
      {shared ? (
        <div role="alert" data-testid="face-refusal" style={{ display: 'flex', gap: 12, alignItems: 'center', textAlign: 'left' }}>
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <div style={thumb(RED, 102, '0')}>
              {photoUrl && <img src={photoUrl} alt="" loading="eager" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
            </div>
            <span aria-hidden="true" style={{ position: 'absolute', top: -7, right: -7, width: 24, height: 24, borderRadius: '50%', background: RED, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="#fff" strokeWidth={3.5} strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </span>
          </div>
          <div style={{ minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 16, lineHeight: '21px', fontWeight: 700 }}>{wrong}</p>
            {todo && <p style={{ margin: '4px 0 0', fontSize: 15, lineHeight: '21px', fontWeight: 400 }}>{todo}</p>}
            <p style={{ margin: '4px 0 0', fontSize: 12, lineHeight: '17px', fontWeight: 400, opacity: 0.75 }}>{NOT_SAVED}</p>
          </div>
        </div>
      ) : (
        <div role="alert" data-testid="face-refusal" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <div style={{ ...thumb(RED, 102, '0'), flexShrink: 0 }}>
            {photoUrl && <img src={photoUrl} alt="" loading="eager" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />}
          </div>
          <p style={{ margin: 0, fontSize: 15, lineHeight: '21px', fontWeight: 400 }}>{words}</p>
        </div>
      )}
      {showHelp && (
        <a
          href={HELP_URL}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="face-help"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', minHeight: 44, padding: '8px 0', fontSize: 13, lineHeight: '21px', color: 'inherit', textAlign: 'center', textDecoration: 'none' }}
        >
          Think this is wrong?&nbsp;<span style={{ textDecoration: 'underline' }}>Message us</span>
        </a>
      )}
    </>
  );
}

/** Specs 19, 21, 22: "We are a couple act", a real checkbox. */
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
