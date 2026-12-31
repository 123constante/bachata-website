import { FLYER_PROBLEM_COPY, FlyerError, browserReencodeDeps, checkFlyerFile, reencodeFlyer } from '../shared/flyerModel';
import { dropPhoto, keepPhoto, type Slot } from './phoneDraft';
import { safeLink } from './reads';

/** A picked picture: checked, shrunk, kept on the phone; and the QR code on it, read here before anything is sent. */

const QR_WAIT_MS = 6000;
/** For a phone with little room: about 200 KB. */
const SMALL = { maxEdge: 1000, minEdge: 500, targetBytes: 200 * 1024, limitBytes: 400 * 1024 };

/** The words in the QR code of a photo. A flyer's code is small on a big picture, so the sharpest size goes first. */
async function readQr(file: Blob): Promise<string> {
  const [{ default: jsQR }, pic] = await Promise.all([import('jsqr'), browserReencodeDeps.decode(file)]);
  try {
    for (const edge of [1600, 900, 500]) {
      const scale = Math.min(1, edge / Math.max(pic.width, pic.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(pic.width * scale);
      canvas.height = Math.round(pic.height * scale);
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return '';
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(pic.image, 0, 0, canvas.width, canvas.height);
      const px = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const hit = jsQR(px.data, px.width, px.height, { inversionAttempts: 'attemptBoth' })?.data;
      if (hit) return hit;
    }
    return '';
  } finally { pic.close?.(); }
}

/** The booking link in the flyer's QR code; '' when there is none, or it is not a safe web address. Never throws, never waits long. */
export async function qrLink(file: Blob, read: (f: Blob) => Promise<string> = readQr): Promise<string> {
  let t: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<string>((r) => { t = setTimeout(() => r(''), QR_WAIT_MS); });
  const said = await Promise.race([read(file).catch(() => ''), late]);
  clearTimeout(t);
  return safeLink(said);
}

export type Shrunk = { photo: Blob; kept: boolean } | { problem: string };
export interface PhotoDeps { shrink: typeof reencodeFlyer; keep: typeof keepPhoto; drop: typeof dropPhoto }

/** Too big for this phone: a smaller one is kept. `kept: false` = not even that, and the screen says so. */
export async function shrinkAndKeep(slot: Slot, file: File, deps: PhotoDeps = { shrink: reencodeFlyer, keep: keepPhoto, drop: dropPhoto }): Promise<Shrunk> {
  const bad = checkFlyerFile(file);
  if (bad) return { problem: FLYER_PROBLEM_COPY[bad] };
  let photo: Blob;
  try {
    photo = (await deps.shrink(file)).blob;
  } catch (e) {
    return { problem: FLYER_PROBLEM_COPY[e instanceof FlyerError ? e.problem : 'not_image'] };
  }
  if (await deps.keep(slot, photo)) return { photo, kept: true };
  await deps.drop(slot); // the last picture must not come back in this one's place
  const small = await deps.shrink(file, undefined, SMALL).then((x) => x.blob, () => null);
  return { photo, kept: !!small && (await deps.keep(slot, small)) };
}
