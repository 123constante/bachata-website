import { type ReactNode, type Ref, type SyntheticEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { optimizedImageUrl, srcWidthFor } from '@/lib/imageCdn';
import { cn } from '@/lib/utils';

/**
 * The top of the organiser page (drawing: prototype/organiser-page): logo on a
 * soft light, name, city and type, Managed badge, About with More. One layout for
 * phone and computer; every size lives in organiserPhoneLook.css.
 */

/** Names this long drop to the smaller size. */
export const LONG_NAME_CHARS = 70;
const LOGO_PX = 150;

export type PhotoMode = 'cover' | 'contain' | 'none';

/** Square-ish logos fill the tile; wide, tall or unmeasured ones sit whole inside it. */
export function photoModeFor(w: number, h: number): PhotoMode {
  if (!w || !h) return 'contain';
  const r = w / h;
  return r > 0.85 && r < 1.2 ? 'cover' : 'contain';
}

// The page's own fonts, loaded after mount like the DJ page's (djPageTheme.ts).
// Manrope comes from decorativeFonts.ts.
const FONT_LINK_ID = 'organiser-page-fonts';
const FONT_HREF = 'https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=Oswald:wght@500;600&display=swap';

function useOrganiserPageFonts() {
  useEffect(() => {
    if (document.getElementById(FONT_LINK_ID)) return undefined;
    const link = document.createElement('link');
    link.id = FONT_LINK_ID;
    link.rel = 'stylesheet';
    link.href = FONT_HREF;
    document.head.appendChild(link);
    return () => link.remove();
  }, []);
}

/** About: two lines, then More. `full` is the whole bio; `short` is the 150 character cut. */
export function HeroBio({ short, full, truncated, className }: { short: string; full: string; truncated: boolean; className?: string }) {
  const ref = useRef<HTMLParagraphElement | null>(null);
  const [open, setOpen] = useState(false);
  const [clipped, setClipped] = useState(false);
  useLayoutEffect(() => {
    if (open) return undefined;
    const measure = () => {
      const el = ref.current;
      if (el) setClipped(el.scrollHeight > el.clientHeight + 1);
    };
    measure();
    window.addEventListener('resize', measure);
    void document.fonts?.ready.then(measure);
    return () => window.removeEventListener('resize', measure);
  }, [open, short]);
  return (
    <div>
      <p ref={ref} className={cn('org-bio', open && 'org-bio-open', className)} data-testid="hero-bio">{open ? full : short}</p>
      {(truncated || clipped || open) && (
        <button type="button" className="org-more" onClick={() => setOpen((v) => !v)} aria-expanded={open} data-testid="hero-bio-more">
          {open ? 'Show less' : 'More'}
        </button>
      )}
    </div>
  );
}

type Props = {
  avatarUrl: string | null;
  name: string;
  initials: string;
  /** The owner's year, category and city chips (eip slot); visitors get `line` instead. */
  meta?: ReactNode;
  /** The Managed badge, decided by the page. */
  badge: ReactNode;
  nameRef?: Ref<HTMLHeadingElement>;
  nameClassName?: string;
  nameSlot?: ReactNode;
  /** `City, type` under the name (visitors only), or null. */
  line?: string | null;
  bio: ReactNode;
  aboutSlot?: ReactNode;
  photoSlot?: ReactNode;
};

export default function OrganiserHeroM({ avatarUrl, name, initials, meta, badge, nameRef, nameClassName, nameSlot, line, bio, aboutSlot, photoSlot }: Props) {
  useOrganiserPageFonts();
  const [loaded, setLoaded] = useState<{ url: string; mode: PhotoMode } | null>(null);
  const mode: PhotoMode = !avatarUrl ? 'none' : loaded?.url === avatarUrl ? loaded.mode : 'contain';
  const onLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (avatarUrl) setLoaded({ url: avatarUrl, mode: photoModeFor(naturalWidth, naturalHeight) });
  };
  const onError = () => { if (avatarUrl) setLoaded({ url: avatarUrl, mode: 'none' }); };

  return (
    <header data-testid="org-photo-hero" data-photo-mode={mode}>
      <div className="org-hero">
        <div className="org-logo-box">
          <div className="org-logo">
            {avatarUrl && mode !== 'none' ? (
              <img src={optimizedImageUrl(avatarUrl, srcWidthFor(LOGO_PX))} alt={name} width={LOGO_PX} height={LOGO_PX} loading="eager" onLoad={onLoad} onError={onError} style={{ objectFit: mode }} data-testid="org-photo-hero-fg" />
            ) : (
              <span data-testid="org-photo-hero-initials">{initials}</span>
            )}
          </div>
          {photoSlot}
        </div>
      </div>
      <div className="org-heroname" data-testid="org-photo-hero-text">
        {/* The owner's Name pencil sits BESIDE the heading, never inside it (it would join the heading's name). */}
        <div className="org-name-row">
          <h1 ref={nameRef} className={cn(name.trim().length >= LONG_NAME_CHARS && 'org-name-long', nameClassName)} data-testid="org-photo-hero-name">{name}</h1>
          {nameSlot}
        </div>
        {line ? <p className="org-line" data-testid="org-photo-hero-line">{line}</p> : null}
        {meta}
        {badge ? <div className="org-badge">{badge}</div> : null}
        {bio}
        {aboutSlot}
      </div>
    </header>
  );
}
