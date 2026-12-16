// Person photo framing (flag: facePhoto2). Decides whether a picked photo can go up as it
// is, needs a zoom onto the face (the person confirms it), or must be refused.
// Reuses facePhoto.ts's self-hosted loaders; its rules are its own. Slice s0: no callers.
import { reportClientErrorLazy } from '@/lib/reportClientErrorLazy';
import { cached, detector, draw, LANDMARKER_MODEL, OVAL, vision, type Box } from '@/lib/facePhoto';

export type FrameRefusal = 'none' | 'many' | 'cut' | 'far' | 'one-small' | 'too-many';
/** Pixels of the upright original. */
export type Square = { x: number; y: number; side: number };
export type FrameResult =
  | { kind: 'ok' } // upload the original as picked
  /** width/height: the upright original. Show the zoom; upload blob only after confirm. */
  | { kind: 'zoom'; square: Square; width: number; height: number; blob: Blob }
  | { kind: 'refused'; reason: FrameRefusal }
  | { kind: 'unchecked' }; // load failed, threw, over 8s: let the upload through
export type FrameJudgement = { kind: 'ok' } | { kind: 'zoom'; square: Square } | { kind: 'refused'; reason: FrameRefusal };
type Mark = { x: number; y: number };

const SLACK = 0.02; // a face may leave the centre square, or its oval the picture, by this much
const OK_WIDTH = 0.4; // one face: box width / centre-square side for "as is"
const FILL = 0.5; // one face fills half the zoom square
const LIFT = 0.05; // zoom centre moves up by this x side (room for hair, less chest)
const PAIR_WIDTH = 0.25; // couple: each box width / square side
const PAIR_PAD = 0.4; // couple: union box grows by this x the larger face width, each side
const MIN_SIDE = 200; // a zoom square under this many pixels of the person's own picture is too blurry: far
const SQUARE_MAX = 1000;
const WHOLE_MAX = 1600;
const OUT_MAX = 1024;
const FIT_PX = 1; // a face may pass the zoom square edge by this many pixels (rounding)
const LIMIT_MS = 8000;

const refuse = (reason: FrameRefusal): FrameJudgement => ({ kind: 'refused', reason });
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

function within(b: Box, x: number, y: number, side: number, slack: number) {
  return b.originX >= x - slack && b.originY >= y - slack && b.originX + b.width <= x + side + slack && b.originY + b.height <= y + side + slack;
}

/** A square of `side` centred on (cx, cy), capped to the picture and clamped inside it. */
function place(cx: number, cy: number, side: number, W: number, H: number): Square {
  const s = Math.floor(Math.min(side, W, H));
  return { x: Math.round(clamp(cx - s / 2, 0, W - s)), y: Math.round(clamp(cy - s / 2, 0, H - s)), side: s };
}

/** The pure decision. Boxes are in pixels of the judged picture; outside is a fraction of its short side.
 * scale: pixels of the judged picture per pixel of the person's own picture (default 1), so "far"
 * is measured on their own pixels even when the judged picture was resized first. */
export function judgeFrame(input: { width: number; height: number; boxes: Box[]; meshCount: number; outside: number | null; faces: 1 | 2; scale?: number }): FrameJudgement {
  const { width: W, height: H, boxes, meshCount, outside, faces } = input;
  // never under 1: the zoom square is saved as cut, so it is never under MIN_SIDE of the judged picture
  const minSide = MIN_SIDE * Math.max(1, input.scale ?? 1);
  if (boxes.length === 0) return refuse('none');
  const people = Math.max(boxes.length, meshCount);
  if (faces === 1 && people >= 2) return refuse('many');
  if (faces === 2 && people >= 3) return refuse('too-many');
  if (outside !== null && outside > SLACK) return refuse('cut');
  // Couple asked, one head seen: never pass or zoom that one face under "your faces".
  if (faces === 2 && boxes.length < 2) return refuse('one-small');
  const s = Math.min(W, H);
  const cx0 = (W - s) / 2;
  const cy0 = (H - s) / 2;
  const inCentre = (b: Box) => within(b, cx0, cy0, s, SLACK * s);

  if (people === 1) {
    const b = boxes[0];
    if (b.width / s >= OK_WIDTH && inCentre(b)) return { kind: 'ok' };
    const want = Math.min(b.width / FILL, s);
    const sq = place(b.originX + b.width / 2, b.originY + b.height / 2 - LIFT * want, want, W, H);
    if (sq.side < minSide) return refuse('far');
    if (!within(b, sq.x, sq.y, sq.side, FIT_PX)) return refuse('cut');
    return { kind: 'zoom', square: sq };
  }

  // Two people. The detector must see both heads to frame them.
  if (boxes.length < 2) return refuse('one-small');
  const [a, b] = boxes;
  if (inCentre(a) && inCentre(b) && a.width / s >= PAIR_WIDTH && b.width / s >= PAIR_WIDTH) return { kind: 'ok' };
  const pad = PAIR_PAD * Math.max(a.width, b.width);
  const x0 = Math.min(a.originX, b.originX) - pad;
  const y0 = Math.min(a.originY, b.originY) - pad;
  const x1 = Math.max(a.originX + a.width, b.originX + b.width) + pad;
  const y1 = Math.max(a.originY + a.height, b.originY + b.height) + pad;
  const sq = place((x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0), W, H);
  const small = (f: Box) => f.width / sq.side < PAIR_WIDTH || !within(f, sq.x, sq.y, sq.side, FIT_PX);
  if (small(a) || small(b)) return refuse('one-small');
  if (sq.side < minSide) return refuse('far');
  return { kind: 'zoom', square: sq };
}

/** Adds the boxes of `more` that are not the same head as one already in `boxes`
 * (centres closer than half the smaller box width). */
export function mergeBoxes(boxes: Box[], more: Box[]): Box[] {
  const out = [...boxes];
  for (const m of more) {
    const same = out.some((b) => {
      const dx = b.originX + b.width / 2 - (m.originX + m.width / 2);
      const dy = b.originY + b.height / 2 - (m.originY + m.height / 2);
      return Math.hypot(dx, dy) < Math.min(b.width, m.width) / 2;
    });
    if (!same) out.push(m);
  }
  return out;
}

/** How far the face oval leaves the whole picture, as a fraction of its short side. */
export function ovalOffPicture(marks: Mark[], W: number, H: number): number | null {
  if (!marks.length) return null;
  const s = Math.min(W, H);
  let worst = 0;
  for (const j of OVAL) {
    const m = marks[j];
    if (!m) continue;
    const x = m.x * W;
    const y = m.y * H;
    worst = Math.max(worst, Math.max(-x, x - W, -y, y - H) / s);
  }
  return worst;
}

type Landmarker = { detect(i: unknown): { faceLandmarks?: Mark[][] } };
type MeshMp = { FaceLandmarker: { createFromOptions(fs: unknown, o: unknown): Promise<Landmarker> } };
const meshes = cached(async () => {
  const { mp, fs } = await vision.get();
  return (mp as unknown as MeshMp).FaceLandmarker.createFromOptions(fs, {
    baseOptions: { modelAssetPath: LANDMARKER_MODEL },
    numFaces: 4,
  });
});

async function frameFile(file: Blob, faces: 1 | 2, scale: number): Promise<FrameResult> {
  const face = await detector.get();
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const W = bmp.width;
    const H = bmp.height;
    const s = Math.min(W, H);
    const side = Math.min(s, SQUARE_MAX);
    const k = s / side;
    const look = (x0: number, y0: number): Box[] =>
      face.detect(draw(bmp, x0, y0, s, s, side, side)).detections.flatMap((d) =>
        d.boundingBox
          ? [{ originX: x0 + d.boundingBox.originX * k, originY: y0 + d.boundingBox.originY * k, width: d.boundingBox.width * k, height: d.boundingBox.height * k }]
          : [],
      );
    let boxes = look((W - s) / 2, (H - s) / 2);
    // An off-centre face, or a partner outside the centre square: look at both end squares too.
    if (W !== H && (boxes.length === 0 || (faces === 2 && boxes.length < 2))) {
      boxes = mergeBoxes(boxes, look(0, 0));
      boxes = mergeBoxes(boxes, W > H ? look(W - s, 0) : look(0, H - s));
    }
    let meshCount = 0;
    let outside: number | null = null;
    if (boxes.length > 0) {
      const mesh = await meshes.get();
      const z = Math.min(1, WHOLE_MAX / Math.max(W, H));
      const all = mesh.detect(draw(bmp, 0, 0, W, H, Math.round(W * z), Math.round(H * z))).faceLandmarks ?? [];
      meshCount = all.length;
      for (const marks of all) {
        const o = ovalOffPicture(marks, W, H);
        if (o !== null) outside = Math.max(outside ?? 0, o);
      }
    }
    const v = judgeFrame({ width: W, height: H, boxes, meshCount, outside, faces, scale });
    if (v.kind !== 'zoom') return v;
    const out = Math.min(v.square.side, OUT_MAX);
    const c = draw(bmp, v.square.x, v.square.y, v.square.side, v.square.side, out, out);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.9));
    if (!blob) throw new Error('no blob');
    return { kind: 'zoom', square: v.square, width: W, height: H, blob };
  } finally {
    bmp.close?.();
  }
}

async function measure(file: Blob, faces: 1 | 2, scale: number): Promise<FrameResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const run = frameFile(file, faces, scale).catch((): FrameResult => ({ kind: 'unchecked' }));
    const timeout = new Promise<FrameResult>((res) => {
      timer = setTimeout(() => {
        // a hung loader must not block the next pick
        vision.dropIfPending();
        detector.dropIfPending();
        meshes.dropIfPending();
        res({ kind: 'unchecked' });
      }, LIMIT_MS);
    });
    return await Promise.race([run, timeout]);
  } catch {
    return { kind: 'unchecked' };
  } finally {
    clearTimeout(timer);
  }
}

/** Never throws. faces: 2 for a couple act. scale: pixels of `file` per pixel of the person's own
 * picture, when `file` is a resized crop of it (default 1: `file` is their own picture). */
export async function frameFacePhoto(file: Blob, opts?: { faces?: 1 | 2; scale?: number }): Promise<FrameResult> {
  const r = await measure(file, opts?.faces ?? 1, opts?.scale ?? 1);
  // Fixed tag only: never a file name, user id, message or photo.
  if (r.kind === 'refused') reportClientErrorLazy(new Error(`face_photo2:${r.reason}`), 'error');
  if (r.kind === 'unchecked') reportClientErrorLazy(new Error('face_photo2:unchecked'), 'error');
  return r;
}
