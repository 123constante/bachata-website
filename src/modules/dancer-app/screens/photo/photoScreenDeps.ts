import { APP_HOME_PATH, APP_WELCOME_PATH, sendsUnfinishedBack } from '@/lib/accountRouting';
import { sanitizeReturnTo } from '@/lib/authRouting';
import { checkFacePhoto } from '@/lib/facePhoto';
import { frameFacePhoto } from '@/lib/faceFrame';
import { decodePhoto } from './decodeImage';
import { realPhotoDeps, type PhotoFlowDeps } from './photoFlow';

const DEFAULT_RETURN = '/app/me';

/** Where to go after a successful save: ?return= when safe, else Me. Never back into the photo screen or the auth page. */
export const returnPathFor = (raw: string | null): string => sanitizeReturnTo(raw, { exclude: '/app/me/photo' }) ?? DEFAULT_RETURN;

/**
 * Where Back goes: ?back= (the screen the door was on), else ?return=, both checked as returnPathFor checks. While the photo is
 * still missing (`unfinished`), Home when that is unknown, unsafe, or a page that would send the person straight back here.
 * The sign-up walk's own way back (return=/app/welcome) is kept.
 */
export const backPathFor = (back: string | null, ret: string | null, unfinished: boolean): string => {
  const safe = sanitizeReturnTo(back ?? ret, { exclude: '/app/me/photo' });
  if (!unfinished) return safe ?? DEFAULT_RETURN;
  if (back === null && safe?.split('?')[0] === APP_WELCOME_PATH) return safe;
  return safe && !sendsUnfinishedBack(safe) ? safe : APP_HOME_PATH;
};

/** The photo flow's dependencies, swappable by tests (the real ones are upload + save + delete, the face check and,
 * flags.facePhoto2, the frame check). */
export const photoScreenDeps: { flow: PhotoFlowDeps; decode: typeof decodePhoto; check: typeof checkFacePhoto; frame: typeof frameFacePhoto } = {
  flow: realPhotoDeps,
  decode: decodePhoto,
  check: checkFacePhoto,
  frame: frameFacePhoto,
};
