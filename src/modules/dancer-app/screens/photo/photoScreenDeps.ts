import { sanitizeReturnTo } from '@/lib/authRouting';
import { checkFacePhoto } from '@/lib/facePhoto';
import { frameFacePhoto } from '@/lib/faceFrame';
import { decodePhoto } from './decodeImage';
import { realPhotoDeps, type PhotoFlowDeps } from './photoFlow';

const DEFAULT_RETURN = '/app/me';

/** Where to go after a successful save: ?return= when safe, else Me. Never back into the photo screen or the auth page. */
export const returnPathFor = (raw: string | null): string => sanitizeReturnTo(raw, { exclude: '/app/me/photo' }) ?? DEFAULT_RETURN;

/** The photo flow's dependencies, swappable by tests (the real ones are upload + save + delete, the face check and,
 * flags.facePhoto2, the frame check). */
export const photoScreenDeps: { flow: PhotoFlowDeps; decode: typeof decodePhoto; check: typeof checkFacePhoto; frame: typeof frameFacePhoto } = {
  flow: realPhotoDeps,
  decode: decodePhoto,
  check: checkFacePhoto,
  frame: frameFacePhoto,
};
