import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { judgeFrame, mergeBoxes, ovalOffPicture } from '../faceFrame';
import { OVAL, type Box } from '../facePhoto';

const URL_ = '/mediapipe/0.10.14/vision_bundle.mjs';
const report = vi.fn();
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: (...a: unknown[]) => report(...a) }));

const box = (originX: number, originY: number, width: number, height = width): Box => ({ originX, originY, width, height });
const zoom = (x: number, y: number, side: number) => ({ kind: 'zoom', square: { x, y, side } });
const no = (reason: string) => ({ kind: 'refused', reason });
const OK = { kind: 'ok' };

type Row = [name: string, input: { width?: number; height?: number; boxes: Box[]; meshCount?: number; outside?: number | null; faces?: 1 | 2; scale?: number }, want: unknown];
const rows: Row[] = [
  // one face
  ['no box is none, even with a mesh', { boxes: [], meshCount: 1 }, no('none')],
  ['two boxes is many', { boxes: [box(100, 100, 300), box(600, 100, 300)] }, no('many')],
  ['one box but two meshes is many', { boxes: [box(300, 300, 400)], meshCount: 2 }, no('many')],
  ['oval 0.02 off the picture is still ok', { boxes: [box(300, 300, 400)], outside: 0.02 }, OK],
  ['oval 0.021 off the picture is cut', { boxes: [box(300, 300, 400)], outside: 0.021 }, no('cut')],
  ['width exactly 0.40 inside the centre is ok', { boxes: [box(300, 300, 400)] }, OK],
  ['width 0.399 zooms: face fills half, centre lifted 0.05 x side', { boxes: [box(300, 300, 399)] }, zoom(101, 61, 798)],
  ['box 0.02 past the centre square is ok (slack)', { boxes: [box(-20, 300, 400)] }, OK],
  ['box 0.021 past the left edge cannot fit the zoom: cut', { boxes: [box(-21, 300, 400)] }, no('cut')],
  // brief face-photo2-far: scale = judged pixels per pixel of the person's own picture; far = under 200 OWN pixels
  ['scale 1 is the same as no scale (AvatarUpload): side 200 zooms', { boxes: [box(450, 450, 100)], scale: 1 }, zoom(400, 390, 200)],
  ['scale 1 is the same as no scale (AvatarUpload): side 198 is far', { boxes: [box(450, 450, 99)], scale: 1 }, no('far')],
  ['small source stretched to 1024 (scale 2.56): side 400 is 156 own px: far', { width: 1024, height: 1024, boxes: [box(412, 412, 200)], scale: 2.56 }, no('far')],
  ['small source stretched to 1024 (scale 2.56): side 512 is 200 own px: zoom', { width: 1024, height: 1024, boxes: [box(384, 384, 256)], scale: 2.56 }, zoom(256, 230, 512)],
  // brief face-photo2-far-fix: scale never counts under 1, the square is saved as cut from the judged picture
  ['large source shrunk to 1024 (scale 0.256) counts as 1: side 120 is far', { width: 1024, height: 1024, boxes: [box(482, 482, 60)], scale: 0.256 }, no('far')],
  ['large source shrunk to 1024 (scale 0.256) counts as 1: side 52 is far', { width: 1024, height: 1024, boxes: [box(487, 487, 26)], scale: 0.256 }, no('far')],
  ['large source shrunk to 1024 (scale 0.256) counts as 1: side 200 zooms', { width: 1024, height: 1024, boxes: [box(450, 450, 100)], scale: 0.256 }, zoom(400, 390, 200)],
  ['couple, small source (scale 2.56): both faces under 100 own px: one-small', { width: 1024, height: 1024, faces: 2, boxes: [box(400, 450, 100), box(520, 450, 100)], scale: 2.56 }, no('one-small')],
  ['width 100 gives side 200: zoom', { boxes: [box(450, 450, 100)] }, zoom(400, 390, 200)],
  ['width 99 gives side 198: far', { boxes: [box(450, 450, 99)] }, no('far')],
  ['a box taller than the zoom square is cut', { boxes: [box(450, 300, 100, 300)] }, no('cut')],
  ['face at the top edge: square stays inside', { boxes: [box(450, 0, 100)] }, zoom(400, 0, 200)],
  ['face at the bottom edge: square stays inside', { boxes: [box(450, 900, 100)] }, zoom(400, 800, 200)],
  ['face at the left edge: square stays inside', { boxes: [box(0, 450, 100)] }, zoom(0, 390, 200)],
  ['landscape: face at the right edge, square clamped', { width: 2000, height: 1000, boxes: [box(1800, 400, 150)] }, zoom(1700, 310, 300)],
  ['landscape: big face off-centre, side capped at the short side', { width: 2000, height: 1000, boxes: [box(1300, 100, 600)] }, zoom(1000, 0, 1000)],
  ['landscape: big face in the centre square is ok', { width: 2000, height: 1000, boxes: [box(700, 100, 600)] }, OK],
  ['portrait: face above the centre square zooms to the top', { width: 1000, height: 2000, boxes: [box(400, 100, 300)] }, zoom(250, 0, 600)],
  // couple
  // brief face-photo2-s2c: couple asked, one head seen is always one-small, never ok/zoom/far
  ['couple, one person big and centred: one-small', { faces: 2, boxes: [box(300, 300, 400)] }, no('one-small')],
  ['couple, one person that would zoom: one-small, no zoom', { faces: 2, boxes: [box(300, 300, 399)] }, no('one-small')],
  ['couple, one person far: one-small', { faces: 2, boxes: [box(450, 450, 99)] }, no('one-small')],
  ['one face mode, same photo still zooms', { faces: 1, boxes: [box(300, 300, 399)] }, zoom(101, 61, 798)],
  ['couple, three meshes: too-many', { faces: 2, boxes: [box(200, 300, 250), box(550, 300, 250)], meshCount: 3 }, no('too-many')],
  ['couple, three boxes: too-many', { faces: 2, boxes: [box(0, 0, 200), box(300, 0, 200), box(600, 0, 200)] }, no('too-many')],
  ['couple, both 0.25 inside the centre: ok', { faces: 2, boxes: [box(200, 300, 250), box(550, 300, 250)] }, OK],
  ['couple, one 0.249: zoom on both heads', { faces: 2, boxes: [box(200, 300, 250), box(550, 300, 249)] }, zoom(100, 26, 799)],
  ['couple, zoom keeps each at exactly 0.25: zoom', { width: 2000, height: 2000, faces: 2, boxes: [box(400, 400, 200), box(840, 400, 200)] }, zoom(320, 100, 800)],
  ['couple, zoom leaves one at 0.249: one-small', { width: 2000, height: 2000, faces: 2, boxes: [box(400, 400, 200), box(840, 400, 199)] }, no('one-small')],
  ['couple, one tiny face far away: one-small', { faces: 2, boxes: [box(100, 100, 400), box(700, 700, 90)] }, no('one-small')],
  ['couple, both tiny: one-small', { faces: 2, boxes: [box(400, 400, 40), box(460, 400, 40)] }, no('one-small')],
  ['couple, two meshes but one box: one-small', { faces: 2, boxes: [box(300, 300, 400)], meshCount: 2 }, no('one-small')],
  ['couple, an oval off the picture: cut', { faces: 2, boxes: [box(200, 300, 250), box(550, 300, 250)], outside: 0.03 }, no('cut')],
  // 1px of slack on the zoom fit (s1)
  ['one face 1px past the zoom square: zoom', { boxes: [box(-1, 450, 100)] }, zoom(0, 390, 200)],
  ['one face 2px past the zoom square: cut', { boxes: [box(-2, 450, 100)] }, no('cut')],
  ['couple, a face 1px past the zoom square: zoom', { width: 2000, height: 1000, faces: 2, boxes: [box(1500, 400, 200), box(1801, 400, 200)] }, zoom(1339, 170, 661)],
  ['couple, a face 2px past the zoom square: one-small', { width: 2000, height: 1000, faces: 2, boxes: [box(1500, 400, 200), box(1802, 400, 200)] }, no('one-small')],
  ['couple at the landscape edge: square clamped inside', { width: 2000, height: 1000, faces: 2, boxes: [box(1500, 400, 200), box(1750, 400, 200)] }, zoom(1390, 195, 610)],
];

describe('judgeFrame', () => {
  it.each(rows)('%s', (_n, i, want) => {
    const v = judgeFrame({ width: i.width ?? 1000, height: i.height ?? 1000, boxes: i.boxes, meshCount: i.meshCount ?? 1, outside: i.outside ?? null, faces: i.faces ?? 1, scale: i.scale });
    expect(v).toEqual(want);
    if (v.kind === 'zoom') {
      const { x, y, side } = v.square;
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + side).toBeLessThanOrEqual(i.width ?? 1000);
      expect(y + side).toBeLessThanOrEqual(i.height ?? 1000);
    }
  });
});

describe('mergeBoxes drops a second sighting of the same head', () => {
  it('centres closer than half the smaller width are one head', () => {
    const a = box(100, 100, 200); // centre 200,200
    expect(mergeBoxes([a], [box(140, 100, 180)])).toEqual([a]); // centre 230,190: 31.6 < 90
    expect(mergeBoxes([a], [box(195, 100, 200)])).toEqual([a]); // 95 apart, under 100: one head
  });
  it('exactly half the smaller width apart is two heads; nothing found adds nothing', () => {
    const a = box(100, 100, 200);
    expect(mergeBoxes([a], [box(200, 100, 200)])).toEqual([a, box(200, 100, 200)]);
    expect(mergeBoxes([a], [])).toEqual([a]);
    expect(mergeBoxes([], [a])).toEqual([a]);
  });
});

const mesh = (pts: Array<[number, number]>) => {
  const marks = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  OVAL.forEach((j, i) => { const [x, y] = pts[i % pts.length]; marks[j] = { x, y }; });
  return marks;
};

describe('ovalOffPicture measures against the whole picture', () => {
  it('inside is 0; past an edge is a fraction of the short side; none is null', () => {
    expect(ovalOffPicture(mesh([[0.1, 0.5]]), 2000, 1000)).toBe(0);
    expect(ovalOffPicture(mesh([[1.01, 0.5]]), 2000, 1000)).toBeCloseTo(0.02);
    expect(ovalOffPicture(mesh([[0.5, -0.03]]), 1000, 2000)).toBeCloseTo(0.06);
    expect(ovalOffPicture([], 1000, 1000)).toBeNull();
  });
});

// ---- frameFacePhoto with a mocked vision bundle ----
let bmp = { width: 1000, height: 1000, close: vi.fn() };
let canvases: Array<{ width: number; height: number; draws: number[][] }> = [];
beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  report.mockClear();
  canvases = [];
  bmp = { width: 1000, height: 1000, close: vi.fn() };
  vi.stubGlobal('createImageBitmap', vi.fn(async () => bmp));
  vi.stubGlobal('document', {
    createElement: () => {
      const c = {
        width: 0, height: 0, draws: [] as number[][],
        getContext: () => ({ drawImage: (_b: unknown, ...a: number[]) => { c.draws.push(a); } }),
        toBlob: (cb: (b: Blob) => void) => cb(new Blob(['jpg'], { type: 'image/jpeg' })),
      };
      canvases.push(c);
      return c;
    },
  });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.doUnmock(URL_); });

function bundle(found: Box[][], meshes: unknown[] = [mesh([[0.5, 0.5]])]) {
  let n = 0;
  const detect = vi.fn(() => ({ detections: (found[Math.min(n++, found.length - 1)] ?? []).map((b) => ({ boundingBox: b })) }));
  const makeLandmarker = vi.fn(async () => ({ detect: () => ({ faceLandmarks: meshes }) }));
  return {
    detect, makeLandmarker,
    mod: {
      FilesetResolver: { forVisionTasks: async () => ({}) },
      FaceDetector: { createFromOptions: async () => ({ detect }) },
      FaceLandmarker: { createFromOptions: makeLandmarker },
    },
  };
}
async function run<T>(p: Promise<T>) {
  await vi.advanceTimersByTimeAsync(100);
  return p;
}

describe('frameFacePhoto', () => {
  it('ok for one big centred face; no report; four-face mesh; bitmap closed', async () => {
    const b = bundle([[box(300, 300, 400)]]);
    vi.doMock(URL_, () => b.mod);
    const { frameFacePhoto } = await import('../faceFrame');
    expect(await run(frameFacePhoto(new Blob(['x'])))).toEqual({ kind: 'ok' });
    expect(report).not.toHaveBeenCalled();
    expect(bmp.close).toHaveBeenCalled();
    expect(b.makeLandmarker).toHaveBeenCalledWith({}, expect.objectContaining({ numFaces: 4 }));
  });
  it('landscape: boxes map back to original pixels and the zoom blob is cut from the original', async () => {
    bmp = { width: 4000, height: 2000, close: vi.fn() };
    // centre square is x 1000..3000 drawn at 1000px: k = 2. Box (100,300,100) -> (1200,600,200).
    const b = bundle([[box(100, 300, 100)]]);
    vi.doMock(URL_, () => b.mod);
    const { frameFacePhoto } = await import('../faceFrame');
    const r = await run(frameFacePhoto(new Blob(['x'])));
    expect(r).toMatchObject({ kind: 'zoom', square: { x: 1100, y: 480, side: 400 }, width: 4000, height: 2000 });
    expect(r.kind === 'zoom' && r.blob.type).toBe('image/jpeg');
    expect(canvases[0].draws[0]).toEqual([1000, 0, 2000, 2000, 0, 0, 1000, 1000]);
    expect(canvases.at(-1)).toMatchObject({ width: 400, height: 400 });
    expect(canvases.at(-1)!.draws[0]).toEqual([1100, 480, 400, 400, 0, 0, 400, 400]);
    expect(report).not.toHaveBeenCalled();
  });
  it('portrait with no face in the centre looks at the top and bottom squares', async () => {
    bmp = { width: 1000, height: 2000, close: vi.fn() };
    const b = bundle([[], [box(400, 100, 300)], []]);
    vi.doMock(URL_, () => b.mod);
    const { frameFacePhoto } = await import('../faceFrame');
    expect(await run(frameFacePhoto(new Blob(['x'])))).toMatchObject({ kind: 'zoom', square: { x: 250, y: 0, side: 600 } });
    expect(b.detect).toHaveBeenCalledTimes(3);
    expect(canvases[1].draws[0]).toEqual([0, 0, 1000, 1000, 0, 0, 1000, 1000]);
    expect(canvases[2].draws[0]).toEqual([0, 1000, 1000, 1000, 0, 0, 1000, 1000]);
  });
  it('landscape: a face off the centre square, found in the left square, zooms', async () => {
    bmp = { width: 4000, height: 2000, close: vi.fn() };
    // centre x 1000..3000: nothing. Left 0..2000 at k = 2: (100,300,100) -> (200,600,200).
    const b = bundle([[], [box(100, 300, 100)], []]);
    vi.doMock(URL_, () => b.mod);
    const { frameFacePhoto } = await import('../faceFrame');
    expect(await run(frameFacePhoto(new Blob(['x'])))).toMatchObject({ kind: 'zoom', square: { x: 100, y: 480, side: 400 } });
    expect(b.detect).toHaveBeenCalledTimes(3);
    expect(canvases[1].draws[0]).toEqual([0, 0, 2000, 2000, 0, 0, 1000, 1000]);
    expect(canvases[2].draws[0]).toEqual([2000, 0, 2000, 2000, 0, 0, 1000, 1000]);
  });
  it('couple split across the halves: the partner outside the centre is found, the repeat sighting dropped', async () => {
    bmp = { width: 4000, height: 2000, close: vi.fn() };
    // A at (1600,600,400): centre local (300,300,200), left local (800,300,200). B at (2200,600,400): right local (100,300,200).
    const b = bundle([[box(300, 300, 200)], [box(800, 300, 200)], [box(100, 300, 200)]], [mesh([[0.5, 0.5]]), mesh([[0.5, 0.5]])]);
    vi.doMock(URL_, () => b.mod);
    const { frameFacePhoto } = await import('../faceFrame');
    expect(await run(frameFacePhoto(new Blob(['x']), { faces: 2 }))).toMatchObject({ kind: 'zoom', square: { x: 1440, y: 140, side: 1320 } });
    expect(b.detect).toHaveBeenCalledTimes(3);
  });
  it('one face found in the centre: the end squares are not searched', async () => {
    bmp = { width: 4000, height: 2000, close: vi.fn() };
    const b = bundle([[box(100, 300, 100)]]);
    vi.doMock(URL_, () => b.mod);
    const { frameFacePhoto } = await import('../faceFrame');
    await run(frameFacePhoto(new Blob(['x'])));
    expect(b.detect).toHaveBeenCalledTimes(1);
  });
  it('a refusal is reported with the fixed tag; the mesh is never loaded with no box', async () => {
    const b = bundle([[]]);
    vi.doMock(URL_, () => b.mod);
    const { frameFacePhoto } = await import('../faceFrame');
    expect(await run(frameFacePhoto(new Blob(['x'])))).toEqual({ kind: 'refused', reason: 'none' });
    expect(b.makeLandmarker).not.toHaveBeenCalled();
    expect(report).toHaveBeenCalledTimes(1);
    expect((report.mock.calls[0][0] as Error).message).toBe('face_photo2:none');
  });
  it('couple: two meshes and two boxes, both big: ok; three meshes: too-many', async () => {
    const b = bundle([[box(200, 300, 250), box(550, 300, 250)]], [mesh([[0.5, 0.5]]), mesh([[0.5, 0.5]])]);
    vi.doMock(URL_, () => b.mod);
    let m = await import('../faceFrame');
    expect(await run(m.frameFacePhoto(new Blob(['x']), { faces: 2 }))).toEqual({ kind: 'ok' });
    vi.resetModules();
    const c = bundle([[box(200, 300, 250), box(550, 300, 250)]], [mesh([[0.5, 0.5]]), mesh([[0.5, 0.5]]), mesh([[0.5, 0.5]])]);
    vi.doMock(URL_, () => c.mod);
    m = await import('../faceFrame');
    expect(await run(m.frameFacePhoto(new Blob(['x']), { faces: 2 }))).toEqual({ kind: 'refused', reason: 'too-many' });
  });
  it('a load failure gives unchecked, reported', async () => {
    vi.doMock(URL_, () => { throw new Error('offline'); });
    const { frameFacePhoto } = await import('../faceFrame');
    expect(await run(frameFacePhoto(new Blob(['x'])))).toEqual({ kind: 'unchecked' });
    expect((report.mock.calls[0][0] as Error).message).toBe('face_photo2:unchecked');
    expect(report.mock.calls[0][1]).toBe('error');
  });
  it('unchecked after 8 seconds when the loader hangs', async () => {
    vi.doMock(URL_, () => new Promise(() => {}));
    const { frameFacePhoto } = await import('../faceFrame');
    const p = frameFacePhoto(new Blob(['x']));
    await vi.advanceTimersByTimeAsync(7999);
    let done = false;
    void p.then(() => { done = true; });
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await p).toEqual({ kind: 'unchecked' });
    expect(report).toHaveBeenCalledTimes(1);
  });
});
