// The shared uploader's photo check: the browser rules first (faceFrame), then the
// server answers whether the picture is a real photo (edge function photo-face-check,
// admin repo). It fails open: anything but a clear "drawn" or "tomorrow" lets the photo through.
import { getSupabase } from '@/integrations/supabase/getSupabase';
import { draw } from '@/lib/facePhoto';
import { frameFacePhoto, type FrameResult } from '@/lib/faceFrame';
import { reportClientErrorLazy } from '@/lib/reportClientErrorLazy';

/** tomorrow: too many drawings from this person today; the photo was not checked. */
type PhotoCheck = FrameResult | { kind: 'tomorrow' };
type Answer = 'real' | 'drawn' | 'tomorrow';

const LIMIT_MS = 8000; // the whole server step: session, shrinking and the answer
const SEND_MAX = 512; // px, long side of the copy that is sent
const SEND_QUALITY = 0.85;

/** Answers the server gave, by person and picked file. In memory only: a reload checks again. */
const remembered = new Map<string, 'real' | 'drawn'>();

async function fingerprint(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** The crop, shrunk, as base64 without the data: prefix. */
async function smallCopy(crop: Blob): Promise<string> {
  const bmp = await createImageBitmap(crop);
  try {
    const k = Math.min(1, SEND_MAX / Math.max(bmp.width, bmp.height));
    const canvas = draw(bmp, 0, 0, bmp.width, bmp.height, Math.round(bmp.width * k), Math.round(bmp.height * k));
    const [head, body] = canvas.toDataURL('image/jpeg', SEND_QUALITY).split(',');
    if (head !== 'data:image/jpeg;base64' || !body) throw new Error('no jpeg');
    return body;
  } finally {
    bmp.close?.();
  }
}

/** Throws whenever there is no clear answer. late: the time is up, so nothing more is sent or remembered. */
async function ask(crop: Blob, picked: Blob, late: () => boolean): Promise<Answer> {
  if (navigator.onLine === false) throw new Error('offline');
  const supabase = await getSupabase();
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id;
  if (!userId) throw new Error('no session');
  const key = `${userId}:${await fingerprint(picked)}`;
  const known = remembered.get(key);
  if (known) return known;
  const image = await smallCopy(crop);
  if (late()) throw new Error('late');
  const { data, error } = await supabase.functions.invoke('photo-face-check', { body: { image, media_type: 'image/jpeg' }, timeout: LIMIT_MS });
  if (error) throw error;
  const result: unknown = data?.result;
  if (result === 'tomorrow') return result;
  if (result !== 'real' && result !== 'drawn') throw new Error('unknown answer');
  if (!late()) remembered.set(key, result);
  return result;
}

/** null: no answer (reported once). Never throws, never over LIMIT_MS. */
async function askInTime(crop: Blob, picked: Blob): Promise<Answer | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let over = false;
  try {
    const timeout = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => { over = true; reject(new Error('timeout')); }, LIMIT_MS);
    });
    return await Promise.race([ask(crop, picked, () => over), timeout]);
  } catch {
    // Fixed tag only: never a file name, user id, message or photo.
    reportClientErrorLazy(new Error('face_photo2:check_failed'), 'error');
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** frameFacePhoto, then "is this a real photo?". picked: the file the person chose, only used to
 * remember its answer; the crop is what is sent. Never throws. */
export async function checkFacePhoto(crop: Blob, picked: Blob, opts?: Parameters<typeof frameFacePhoto>[1]): Promise<PhotoCheck> {
  const framed = await frameFacePhoto(crop, opts);
  if (framed.kind === 'refused') return framed;
  const answer = await askInTime(crop, picked);
  if (answer === 'tomorrow') return { kind: 'tomorrow' };
  if (answer !== 'drawn') return framed;
  reportClientErrorLazy(new Error('face_photo2:drawn'), 'error');
  return { kind: 'refused', reason: 'drawn' };
}
