import { useState } from 'react';
import { photoOnly } from '@/lib/authRouting';
import { buildCookie, currentHost, isHttps, isSiteHost } from '@/lib/signedInHint';
import { REQUIRED_STEPS } from '../../api/nextStep';
import type { MyDancerEdit } from '../../api/types';

/** The shared photoOnly rule, read from the profile the /app screens already load. */
export const photoNudgeDue = (p: Pick<MyDancerEdit, 'strength'>): boolean =>
  photoOnly(p.strength.missing.filter((m) => REQUIRED_STEPS.has(m)));

/** The event pop-up's words when only the photo is missing. Its title and "Continue browsing" stay as they are. */
export const PHOTO_ASK = { popup: 'Add your photo, then you\u2019re on the list.', button: 'Add my photo' } as const;

/** Home's greyed "Share my page" line when the photo is all that keeps the page from being public. */
export const SHARE_PHOTO_REASON = 'Your page is not public yet. Add your photo first.';

/**
 * "Not now": one site-wide cookie holding only the time of the tap, because every event has its own address and so
 * its own phone storage. Sign-out clears it (lib/personScopedStorage). Cookies blocked = the card shows again.
 */
export const PHOTO_LATER_COOKIE = 'bc_photo_later';
export const PHOTO_LATER_S = 3 * 24 * 60 * 60;

const readLater = (now = Date.now()): boolean => {
  try {
    const raw = document.cookie.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${PHOTO_LATER_COOKIE}=`));
    const at = Number(raw?.slice(PHOTO_LATER_COOKIE.length + 1));
    return at > 0 && at <= now && now - at < PHOTO_LATER_S * 1000;
  } catch {
    return false;
  }
};

/** Whether to draw the "Add your photo" card, and what "Not now" does. `due` = this dancer lacks only the photo. */
export const usePhotoNudge = (due: boolean): { show: boolean; notNow: () => void } => {
  const [hidden, setHidden] = useState(false);
  return {
    show: due && !hidden && !readLater(),
    notNow: () => {
      try {
        document.cookie = buildCookie(PHOTO_LATER_COOKIE, String(Date.now()), PHOTO_LATER_S, isHttps(), isSiteHost(currentHost()));
      } catch {
        /* cookies blocked: hidden on this screen only */
      }
      setHidden(true);
    },
  };
};
