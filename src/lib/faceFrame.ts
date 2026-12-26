// Person photo framing. Decides whether a picked photo can go up as it
// is, needs a zoom onto the face (the person confirms it), or must be refused.
// Reuses facePhoto.ts's self-hosted loaders; its rules are its own.
import { reportClientErrorLazy } from '@/lib/reportClientErrorLazy';
import { cached, detector, draw, LANDMARKER_MODEL, OVAL, vision, type Box } from '@/lib/facePhoto';

/** turned: not looking at the camera. drawn: a drawing or AI picture (no check answers this yet).
 * Both only with `strict` (the shared uploader). */
export type FrameRefusal = 'none' | 'many' | 'cut' | 'far' | 'one-small' | 'too-many' | 'turned' | 'drawn';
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
const MIN_FACE = 100; // strict: a face under this many of the person's own pixels is blurry however it is zoomed
const MAX_YAW = 35; // strict: degrees a head may turn left or right
const TURN_CROP = 2; // the turn is measured on a square this x the face box, not on the whole picture
const FIND_MS = 1500; // the move box waits this long for findFace, then opens without it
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
 * is measured on their own pixels even when the judged picture was resized first.
 * strict: the shared uploader's blur rules, for a photo the person may have zoomed by hand. */
export function judgeFrame(input: { width: number; height: number; boxes: Box[]; meshCount: number; outside: number | null; faces: 1 | 2; scale?: number; strict?: boolean }): FrameJudgement {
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
  const blurry = (b: Box) => input.strict === true && b.width < MIN_FACE * Math.max(1, input.scale ?? 1);
  // "As is" sends the whole centre square, so a hand-zoomed one needs as many own pixels as our own zoom does.
  const squareBlurry = input.strict === true && s < minSide;
  const inCentre = (b: Box) => within(b, cx0, cy0, s, SLACK * s);

  if (people === 1) {
    const b = boxes[0];
    if (blurry(b) || squareBlurry) return refuse('far');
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
  if (blurry(a) || blurry(b)) return refuse('one-small');
  if (squareBlurry) return refuse('far');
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

/** Degrees the head is turned left or right, from MediaPipe's 4x4 face matrix (column by column); null when unreadable. */
export function yawOf(matrix: ArrayLike<number> | undefined): number | null {
  if (!matrix || matrix.length < 11) return null;
  const yaw = Math.abs((Math.atan2(matrix[8], matrix[10]) * 180) / Math.PI);
  return Number.isFinite(yaw) ? yaw : null;
}

/** The turn rule for a one-face photo. points: face points were found. yaw null: not measured, never blocks. */
export const isTurnedAway = (look: { points: boolean; yaw: number | null }): boolean =>
  !look.points || (look.yaw !== null && look.yaw > MAX_YAW);

type Landmarker = { detect(i: unknown): { faceLandmarks?: Mark[][]; facialTransformationMatrixes?: Array<{ data: ArrayLike<number> }> } };
type MeshMp = { FaceLandmarker: { createFromOptions(fs: unknown, o: unknown): Promise<Landmarker> } };
const meshes = cached(async () => {
  const { mp, fs } = await vision.get();
  return (mp as unknown as MeshMp).FaceLandmarker.createFromOptions(fs, {
    baseOptions: { modelAssetPath: LANDMARKER_MODEL },
    numFaces: 4,
    outputFacialTransformationMatrixes: true,
  });
});

/** How the one face looks, on a square crop around it. */
function lookAt(mesh: Landmarker, bmp: ImageBitmap, face: Box): { points: boolean; yaw: number | null } {
  const sq = place(face.originX + face.width / 2, face.originY + face.height / 2, TURN_CROP * Math.max(face.width, face.height), bmp.width, bmp.height);
  const side = Math.min(sq.side, SQUARE_MAX);
  const seen = mesh.detect(draw(bmp, sq.x, sq.y, sq.side, sq.side, side, side));
  return { points: (seen.faceLandmarks?.length ?? 0) > 0, yaw: yawOf(seen.facialTransformationMatrixes?.[0]?.data) };
}

/** The faces in one square of the picture, in the picture's own pixels. */
function boxesIn(face: Awaited<ReturnType<typeof detector.get>>, bmp: ImageBitmap, x0: number, y0: number, s: number): Box[] {
  const side = Math.min(s, SQUARE_MAX);
  const k = s / side;
  return face.detect(draw(bmp, x0, y0, s, s, side, side)).detections.flatMap((d) =>
    d.boundingBox
      ? [{ originX: x0 + d.boundingBox.originX * k, originY: y0 + d.boundingBox.originY * k, width: d.boundingBox.width * k, height: d.boundingBox.height * k }]
      : [],
  );
}

type FrameRules = { faces: 1 | 2; scale: number; strict: boolean };

async function frameFile(file: Blob, { faces, scale, strict }: FrameRules): Promise<FrameResult> {
  const face = await detector.get();
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const W = bmp.width;
    const H = bmp.height;
    const s = Math.min(W, H);
    const look = (x0: number, y0: number) => boxesIn(face, bmp, x0, y0, s);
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
    const v = judgeFrame({ width: W, height: H, boxes, meshCount, outside, faces, scale, strict });
    // A couple act is exempt from the turn rule.
    if (strict && faces === 1 && v.kind !== 'refused' && isTurnedAway(lookAt(await meshes.get(), bmp, boxes[0]))) {
      return { kind: 'refused', reason: 'turned' };
    }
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

async function measure(file: Blob, rules: FrameRules): Promise<FrameResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const run = frameFile(file, rules).catch((): FrameResult => ({ kind: 'unchecked' }));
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
 * picture, when `file` is a resized crop of it (default 1: `file` is their own picture).
 * strict: also the shared uploader's rules (looking at the camera, no blurry face after a hand zoom). */
export async function frameFacePhoto(file: Blob, opts?: { faces?: 1 | 2; scale?: number; strict?: boolean }): Promise<FrameResult> {
  const r = await measure(file, { faces: opts?.faces ?? 1, scale: opts?.scale ?? 1, strict: opts?.strict ?? false });
  // Fixed tag only: never a file name, user id, message or photo.
  if (r.kind === 'refused') reportClientErrorLazy(new Error(`face_photo2:${r.reason}`), 'error');
  if (r.kind === 'unchecked') reportClientErrorLazy(new Error('face_photo2:unchecked'), 'error');
  return r;
}

/** Starts loading the small face detector, so findFace has it when a photo is picked. Never throws. */
export function warmFaceFinder(): void {
  detector.get().catch(() => undefined);
}

/** A decoded photo: w and h are its upright size, orientation what is still to be applied (1 = upright). */
type PickedPhoto = { source: ImageBitmap; w: number; h: number; orientation: number };

/**
 * Where the biggest face is, as fractions of the whole picked photo; null when none is found.
 * The small detector only (never the 3.8 MB face points model). Never throws, never over 1.5 s.
 */
export async function findFace({ source, w, h, orientation }: PickedPhoto): Promise<{ x: number; y: number } | null> {
  if (orientation !== 1) return null; // a browser that ignored the photo's rotation: the face lies sideways
  let timer: ReturnType<typeof setTimeout> | undefined;
  const search = async () => {
    const face = await detector.get();
    // Squares along the long side, half over each other, so together they cover the whole picture.
    const s = Math.min(w, h);
    const over = Math.max(w, h) - s;
    const steps = Math.ceil(over / (s / 2));
    let best: Box | null = null;
    for (let i = 0; i <= steps; i += 1) {
      const at = steps === 0 ? 0 : Math.round((over * i) / steps);
      for (const b of boxesIn(face, source, w > h ? at : 0, w > h ? 0 : at, s)) if (!best || b.width > best.width) best = b;
    }
    return best && { x: (best.originX + best.width / 2) / w, y: (best.originY + best.height / 2) / h };
  };
  try {
    return await Promise.race([search(), new Promise<null>((res) => { timer = setTimeout(() => res(null), FIND_MS); })]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
