import { type CSSProperties, type ReactNode, type Ref, type SyntheticEvent, useLayoutEffect, useRef, useState } from 'react';
import { optimizedImageUrl } from '@/lib/imageCdn';

/**
 * Mobile organiser hero, photo-header style (brief organiser-photo-header,
 * spec docs/design/organiser-header/*.md on the brief branch). Rendered only
 * when flags.organiserPhotoHeader is on and the page is not desktop.
 *
 * The picture is a full-width square layer behind the text. It moves at half
 * the page's scroll speed and fades out by 420px, computed from the CURRENT
 * scroll on mount and on every scroll, so a restored scroll shows the right
 * state. No position: fixed (the page wrapper can leave a filter behind, which
 * re-anchors fixed children). The owner's photo pencil is a sibling of the
 * moving layer, never inside it.
 */

const GROUND = '#0C0A0D';
const INK = '#F6F1EA';
const GOLD = '#E7BE6E';
const MUTED = '#C9BFB2';
const DISPLAY = 'Fraunces, Georgia, serif';
/** vercel.json images.sizes step covering ~780px (390 css px at 2x). */
const PHOTO_SRC_WIDTH = 960;
/** Names this long drop to the smaller size (spec manager-long-name-plus-badges). */
export const LONG_NAME_CHARS = 70;
export const FADE_BY_PX = 420;

export type PhotoMode = 'cover' | 'contain' | 'none';

/** Square-ish pictures fill; wide, tall or small ones sit whole over a blurred copy. */
export function photoModeFor(w: number, h: number): PhotoMode {
  if (!w || !h) return 'contain';
  const r = w / h;
  return r > 0.85 && r < 1.2 ? 'cover' : 'contain';
}

/** The picture layer's style at a given window scroll. */
export function parallaxFor(scrollY: number, reduced: boolean): { transform: string; opacity: string } {
  if (reduced) return { transform: 'none', opacity: '1' };
  const y = Math.max(0, scrollY);
  return { transform: `translateY(${y * 0.5}px)`, opacity: String(Math.max(0, 1 - y / FADE_BY_PX)) };
}

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

type Props = {
  avatarUrl: string | null;
  name: string;
  initials: string;
  /** The meta line, or the owner's meta chips (eip slot). */
  meta: ReactNode;
  /** Full profile and Managed marks (their own conditions, decided by the page). */
  marks: ReactNode;
  nameRef?: Ref<HTMLHeadingElement>;
  nameClassName?: string;
  nameSlot?: ReactNode;
  /** The white `City · Category` line under the name (visitors only), or null. */
  line?: string | null;
  /** The bio paragraph (with its own More button), or null for no bio. */
  bio: ReactNode;
  aboutSlot?: ReactNode;
  photoSlot?: ReactNode;
};

export default function OrganiserHeroM({ avatarUrl, name, initials, meta, marks, nameRef, nameClassName, nameSlot, line, bio, aboutSlot, photoSlot }: Props) {
  const picRef = useRef<HTMLDivElement | null>(null);
  // Default to the whole-logo layout until the image reports its size: the box
  // is the same either way, so the switch never moves anything.
  const [loaded, setLoaded] = useState<{ url: string; mode: PhotoMode } | null>(null);
  const mode: PhotoMode = !avatarUrl ? 'none' : loaded?.url === avatarUrl ? loaded.mode : 'contain';
  const src = avatarUrl ? optimizedImageUrl(avatarUrl, PHOTO_SRC_WIDTH) : null;

  useLayoutEffect(() => {
    const el = picRef.current;
    if (!el) return;
    const reduced = prefersReducedMotion();
    const apply = () => {
      const s = parallaxFor(window.scrollY || 0, reduced);
      el.style.transform = s.transform;
      el.style.opacity = s.opacity;
    };
    apply();
    if (reduced) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => { frame = 0; apply(); });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const onLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    if (!avatarUrl) return;
    const img = e.currentTarget;
    setLoaded({ url: avatarUrl, mode: photoModeFor(img.naturalWidth, img.naturalHeight) });
  };
  const onError = () => { if (avatarUrl) setLoaded({ url: avatarUrl, mode: 'none' }); };

  const long = name.trim().length >= LONG_NAME_CHARS;

  return (
    <div data-testid="org-photo-hero" data-photo-mode={mode} style={{ position: 'relative', background: GROUND }}>
      <div
        ref={picRef}
        aria-hidden
        data-testid="org-photo-hero-pic"
        style={{
          position: 'absolute', left: 0, right: 0, top: 0, aspectRatio: '1 / 1', overflow: 'hidden', zIndex: 0,
          pointerEvents: 'none', willChange: 'transform, opacity',
          WebkitMaskImage: 'radial-gradient(110% 96% at 50% 0%,#000 55%,transparent 100%)',
          maskImage: 'radial-gradient(110% 96% at 50% 0%,#000 55%,transparent 100%)',
        }}
      >
        {mode === 'none' && (
          <div data-testid="org-photo-hero-initials" style={{ position: 'absolute', inset: 0, background: `linear-gradient(160deg,#5a4320,${GROUND} 80%)`, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingBottom: 90, font: `700 96px ${DISPLAY}`, color: GOLD }}>
            {initials}
          </div>
        )}
        {mode === 'cover' && src && (
          <img src={src} alt="" onError={onError} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
        )}
        {mode === 'contain' && src && (
          <>
            <img src={src} alt="" style={{ position: 'absolute', inset: -40, maxWidth: 'none', width: 'calc(100% + 80px)', height: 'calc(100% + 80px)', objectFit: 'cover', filter: 'blur(30px) brightness(.5) saturate(1.2)' }} />
            <img src={src} alt="" onLoad={onLoad} onError={onError} data-testid="org-photo-hero-fg" style={{ position: 'absolute', left: 24, right: 24, top: '17.95%', height: '51.28%', width: 'calc(100% - 48px)', objectFit: 'contain', filter: 'drop-shadow(0 8px 24px #0009)' }} />
          </>
        )}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(transparent 50%,rgba(12,10,13,.9) 100%)' }} />
      </div>

      {/* Reserves the picture's upper part; the text overlaps the rest. The
          photo pencil sits here, OUTSIDE the moving layer, so it never fades. */}
      <div style={{ position: 'relative', aspectRatio: '390 / 290' }}>
        {photoSlot && <div style={{ position: 'absolute', right: 22, bottom: 22, width: 24, height: 24, zIndex: 3 }}>{photoSlot}</div>}
      </div>

      <div data-testid="org-photo-hero-text" style={{ position: 'relative', zIndex: 2, textAlign: 'center', padding: '0 16px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'center', lineHeight: 'normal' }}>
          {meta}
          {marks}
        </div>
        {/* The owner's Name pencil sits BESIDE the heading, never inside it. */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, maxWidth: '100%', margin: '6px 0 8px' }}>
          <h1
            ref={nameRef}
            className={nameClassName}
            data-testid="org-photo-hero-name"
            style={{ margin: 0, fontFamily: DISPLAY, fontWeight: 600, fontSize: long ? 34 : 40, lineHeight: long ? 1.02 : 1, color: INK, overflowWrap: 'anywhere', textWrap: 'balance', minWidth: 0 } as CSSProperties}
          >
            {name}
          </h1>
          {nameSlot}
        </div>
        {line ? <p data-testid="org-photo-hero-line" style={{ margin: '0 0 8px', fontSize: 14, fontWeight: 700, color: INK }}>{line}</p> : null}
        {bio}
        {aboutSlot}
      </div>
    </div>
  );
}

/** The spec's meta-line text style, for the page to wrap its meta line in. */
export const heroMetaStyle: CSSProperties = { lineHeight: 'normal', fontSize: 11, fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase', color: GOLD };
/** The spec's bio paragraph style. */
export const heroBioStyle: CSSProperties = { margin: 0, textAlign: 'center', fontSize: 14, lineHeight: 1.4, color: MUTED, fontWeight: 500, whiteSpace: 'pre-line' };
