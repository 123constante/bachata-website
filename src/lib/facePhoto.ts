// Browser-only check that a person photo shows one whole face (flag: facePhoto).
// MediaPipe bundle, wasm and both models are self-hosted under /mediapipe/: prod CSP
// blocks off-origin hosts. Everything loads lazily, so none of it touches the app bundle.
// The vision loader below is also used by cutout.ts; hasFace there keeps its own loader.
// checkFacePhoto's thresholds were measured on 178 real photos: do not change them for
// that rule. faceFrame.ts (flag facePhoto2) reuses the loaders here with its own rules.
import { withOptionalAssetLoad } from '@/lib/staleChunk';
import { reportClientErrorLazy } from '@/lib/reportClientErrorLazy';

export type FaceVerdict = 'ok' | 'none' | 'many' | 'small' | 'cut' | 'unchecked';
export type FaceRefusalVerdict = Exclude<FaceVerdict, 'ok' | 'unchecked'>;
export const isFaceRefusal = (v: FaceVerdict): v is FaceRefusalVerdict => v !== 'ok' && v !== 'unchecked';
/** MediaPipe boundingBox, in pixels of the judged square. */
export type Box = { originX: number; originY: number; width: number; height: number };
type Mark = { x: number; y: number };

const MP_BASE = '/mediapipe/0.10.14';
export const DETECTOR_MODEL = '/mediapipe/models/blaze_face_short_range.tflite';
export const LANDMARKER_MODEL = '/mediapipe/models/face_landmarker.task';
const SLACK = 0.02; // a face may leave the square by this fraction of its side
const MIN_WIDTH = 0.15; // face box width / square side
const SQUARE_MAX = 1000;
const WHOLE_MAX = 1600;
const LIMIT_MS = 8000;

// Face oval landmark indices (MediaPipe face mesh).
export const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];

export function judgeFace(input: { side: number; boxes: Box[]; outside: number | null }): Exclude<FaceVerdict, 'unchecked'> {
  const { side, boxes, outside } = input;
  if (boxes.length === 0) return 'none';
  if (boxes.length > 1) return 'many';
  const b = boxes[0];
  const slack = SLACK * side;
  if (b.originX < -slack || b.originY < -slack || b.originX + b.width > side + slack || b.originY + b.height > side + slack) return 'cut';
  if (b.width / side < MIN_WIDTH) return 'small';
  if (outside === null) return 'ok';
  return outside > SLACK ? 'cut' : 'ok';
}

/** How far the face oval leaves the picture's centre square, as a fraction of its side. */
export function ovalOutside(marks: Mark[], W: number, H: number): number | null {
  if (!marks.length) return null;
  const s = Math.min(W, H);
  const x0 = (W - s) / 2;
  const y0 = (H - s) / 2;
  let worst = 0;
  for (const j of OVAL) {
    const m = marks[j];
    if (!m) continue;
    const x = m.x * W - x0;
    const y = m.y * H - y0;
    worst = Math.max(worst, Math.max(-x, x - s, -y, y - s) / s);
  }
  return worst;
}

type Detector = { detect(i: unknown): { detections: Array<{ boundingBox?: Box }> } };
type Landmarker = { detect(i: unknown): { faceLandmarks?: Mark[][] } };
type Mp = {
  FilesetResolver: { forVisionTasks(path: string): Promise<unknown> };
  FaceDetector: { createFromOptions(fs: unknown, o: unknown): Promise<Detector> };
  FaceLandmarker: { createFromOptions(fs: unknown, o: unknown): Promise<Landmarker> };
};

// A cached loader that forgets a failed load, and (on timeout) one still pending.
export function cached<T>(make: () => Promise<T>) {
  let p: Promise<T> | null = null;
  let done = false;
  return {
    get(): Promise<T> {
      if (!p) {
        done = false;
        const mine = make();
        p = mine;
        mine.then(() => { if (p === mine) done = true; }, () => { if (p === mine) p = null; });
      }
      return p;
    },
    dropIfPending() { if (!done) p = null; },
  };
}

/** The one place that loads the self-hosted vision bundle and its wasm fileset (uncached: callers cache). */
export async function loadVisionBundle<T extends { FilesetResolver: Mp['FilesetResolver'] } = Mp>(): Promise<{ mp: T; fs: unknown }> {
  const mp = (await withOptionalAssetLoad(() => import(/* @vite-ignore */ `${MP_BASE}/vision_bundle.mjs`))) as T;
  const fs = await mp.FilesetResolver.forVisionTasks(`${MP_BASE}/wasm`);
  return { mp, fs };
}
export const vision = cached(() => loadVisionBundle());
export const detector = cached(async () => {
  const { mp, fs } = await vision.get();
  return mp.FaceDetector.createFromOptions(fs, { baseOptions: { modelAssetPath: DETECTOR_MODEL } });
});
const landmarker = cached(async () => {
  const { mp, fs } = await vision.get();
  return mp.FaceLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: LANDMARKER_MODEL }, numFaces: 1 });
});

export function draw(bmp: ImageBitmap, sx: number, sy: number, sw: number, sh: number, w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('no 2d context');
  ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, w, h);
  return c;
}

async function judgeFile(file: Blob): Promise<FaceVerdict> {
  const face = await detector.get();
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const W = bmp.width;
    const H = bmp.height;
    const s = Math.min(W, H);
    const side = Math.min(s, SQUARE_MAX);
    const square = draw(bmp, (W - s) / 2, (H - s) / 2, s, s, side, side);
    const boxes = face.detect(square).detections.flatMap((d) => (d.boundingBox ? [d.boundingBox] : []));
    const first = judgeFace({ side, boxes, outside: null });
    if (first !== 'ok') return first;
    const mesh = await landmarker.get();
    const k = Math.min(1, WHOLE_MAX / Math.max(W, H));
    const whole = draw(bmp, 0, 0, W, H, Math.round(W * k), Math.round(H * k));
    const marks = mesh.detect(whole).faceLandmarks?.[0];
    return judgeFace({ side, boxes, outside: marks ? ovalOutside(marks, W, H) : null });
  } finally {
    bmp.close?.();
  }
}

async function measure(file: Blob): Promise<FaceVerdict> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const run = judgeFile(file).catch((): FaceVerdict => 'unchecked');
    const timeout = new Promise<FaceVerdict>((res) => {
      timer = setTimeout(() => {
        // a hung loader must not block the next pick
        vision.dropIfPending();
        detector.dropIfPending();
        landmarker.dropIfPending();
        res('unchecked');
      }, LIMIT_MS);
    });
    return await Promise.race([run, timeout]);
  } catch {
    return 'unchecked';
  } finally {
    clearTimeout(timer);
  }
}

/** Never throws. 'unchecked' = could not check (load failed, threw, over 8s): let the upload through. */
export async function checkFacePhoto(file: Blob): Promise<FaceVerdict> {
  const verdict = await measure(file);
  // Fixed tag only: never a file name, user id, message or photo.
  if (verdict !== 'ok') reportClientErrorLazy(new Error(`face_photo:${verdict}`), 'error');
  return verdict;
}
