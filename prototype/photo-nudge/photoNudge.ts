import { useState } from 'react';

type HasStrength = { strength: { next_step: string | null } };

/** The one rule every door inside /app uses: the next thing this dancer's profile needs is the photo. */
export const photoNudgeDue = (p: HasStrength): boolean => p.strength.next_step === 'photo';

/** The same rule for a door outside /app (the event page), which knows only the required answers still missing. */
export const photoOnly = (missing: readonly string[]): boolean => missing.length === 1 && missing[0] === 'avatar_url';

/** The event pop-up's words when only the photo is missing. Its title and "Continue browsing" stay today's. */
export const PHOTO_ASK = { popup: 'Add your photo, then you\u2019re on the list.', button: 'Add my photo' } as const;

// Mockup stand-ins. The build keeps "Not now" as a date in one small site-wide cookie for 3 days (cleared at
// sign-out), moves these rules into src/lib/authRouting.ts, and makes the way back from an event's own address
// with eventReturnBridgeHref (the full address, checked).
let later = false;
let wayBack = true;

/** Mockup only: "Start again" on the bar forgets a "Not now" tap. */
export const resetPhotoNudge = (): void => { later = false; };

/** Mockup only: the bar's "No safe way back" case. */
export const setSafeWayBack = (ok: boolean): void => { wayBack = ok; };

/**
 * Where "Add my photo" goes from a door outside /app: the photo screen, with the way back to that page.
 * null = no safe way back, so the door keeps today's link and shows no card.
 */
export const photoDoorHref = (returnTo: string): string | null =>
  wayBack ? `/app/me/photo?return=${encodeURIComponent(returnTo)}` : null;

/**
 * Where "Add my photo" goes from a door inside /app (the Tickets card, a locked tab): the photo screen, then `after`.
 * `after` is always one of the app's own paths, so there is nothing to check.
 */
export const photoScreenHref = (after: string, from: string = after): string =>
  `/app/me/photo?return=${encodeURIComponent(after)}${from === after ? '' : `&back=${encodeURIComponent(from)}`}`;

/** Only the photo stands between this dancer and a public page: Home's "Share my page" line then asks for the photo alone. */
export const photoBlocksShare = (p: { is_active: boolean; complete: boolean; avatar_url: string | null; first_name: string | null; city_name: string | null; dance_role: string | null }): boolean =>
  p.is_active && !p.complete && !p.avatar_url && Boolean(p.first_name && p.city_name && p.dance_role);

export const SHARE_PHOTO_REASON = 'Your page is not public yet. Add your photo first.';

/** Whether to draw the "Add your photo" card, and what "Not now" does. `due` = this dancer lacks only the photo. */
export const usePhotoNudge = (due: boolean): { show: boolean; notNow: () => void } => {
  const [hidden, setHidden] = useState(later);
  return {
    show: due && !hidden,
    notNow: () => { later = true; setHidden(true); },
  };
};
