/**
 * Gig Poster look, part 1 slice S1 (brief #2596): poster top bar + torn bottom strip in the dancer
 * app shell. OFF = the shell exactly as today, no font link, no extra work. The switch is
 * `flags.gigPoster` in src/lib/featureFlags.ts (VITE_ENABLE_GIG_POSTER=true, Vercel env).
 */
import { flags } from '@/lib/featureFlags';

export const GIG_POSTER_ENABLED: boolean = flags.gigPoster;

export const GIG_POSTER_FONTS_HREF =
  'https://fonts.googleapis.com/css2' +
  '?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800' +
  '&family=Fraunces:ital,opsz,wght@1,9..144,500;1,9..144,700' +
  '&family=JetBrains+Mono:wght@600;800' +
  '&family=Inter+Tight:wght@400;600;800' +
  '&display=swap';

/** Appends ONE stylesheet link for the poster fonts; a second call (or a second mount) adds nothing. */
export function loadGigPosterFonts(doc: Pick<Document, 'createElement' | 'head' | 'querySelector'> = document): void {
  if (doc.querySelector(`link[href="${GIG_POSTER_FONTS_HREF}"]`)) return;
  const link = doc.createElement('link');
  link.rel = 'stylesheet';
  link.href = GIG_POSTER_FONTS_HREF;
  doc.head.appendChild(link);
}
