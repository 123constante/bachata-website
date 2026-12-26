/** face-photo3: the shared uploader's own rules (strict): the turn, blur after a hand zoom, and findFace. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isTurnedAway, judgeFrame, yawOf } from '../faceFrame';
import type { Box } from '../facePhoto';

const URL_ = '/mediapipe/0.10.14/vision_bundle.mjs';
const report = vi.fn();
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: (...a: unknown[]) => report(...a) }));

const box = (originX: number, originY: number, width: number, height = width): Box => ({ originX, originY, width, height });
const far = { kind: 'refused', reason: 'far' };
/** A column-by-column 4x4 for a head turned by deg. */
const turned = (deg: number) => {
  const r = (deg * Math.PI) / 180;
  return [Math.cos(r), 0, -Math.sin(r), 0, 0, 1, 0, 0, Math.sin(r), 0, Math.cos(r), 0, 0, 0, 0, 1];
};

describe('the turn rule', () => {
  it.each([[0], [20], [-20], [35], [60], [-90], [150]])('yawOf reads %s degrees either way', (deg) => {
    expect(yawOf(turned(deg))).toBeCloseTo(Math.abs(deg));
  });
  it('an unreadable matrix has no yaw', () => {
    expect(yawOf(undefined)).toBeNull();
    expect(yawOf([1, 2])).toBeNull();
    expect(yawOf(new Array(16).fill(Number.NaN))).toBeNull();
  });
  it.each([
    [{ points: true, yaw: 0 }, false], [{ points: true, yaw: 35 }, false], [{ points: true, yaw: 35.1 }, true],
    [{ points: false, yaw: null }, true], [{ points: true, yaw: null }, false],
  ])('%j: turned away %s', (look, want) => { expect(isTurnedAway(look)).toBe(want); });
});

describe('judgeFrame strict: no blurry face after a hand zoom', () => {
  // The uploader's crop is always 1024 wide; own = the side of the square cut from the photo.
  it.each([
    ['big and sharp', 1024, 500, { kind: 'ok' }],
    ['zoomed to 200 own px, face 100 of them', 200, 512, { kind: 'ok' }],
    ['zoomed to 199 own px', 199, 600, far],
    ['zoomed to 64 own px, face fills it', 64, 900, far],
    ['face 99 own px in a 240 px square (0.41 wide)', 240, 422, far],
    ['face 101 own px in a 240 px square (0.42 wide)', 240, 431, { kind: 'ok' }],
  ])('%s', (_n, own, face, want) => {
    const at = (1024 - face) / 2;
    const input = { width: 1024, height: 1024, boxes: [box(at, at, face)], meshCount: 1, outside: 0, faces: 1 as const, scale: 1024 / own };
    expect(judgeFrame({ ...input, strict: true })).toEqual(want);
    expect(judgeFrame(input)).toEqual({ kind: 'ok' }); // the screens not moved over yet: as before
  });
  it('a couple: each face needs 100 own pixels, and so does the square need 200', () => {
    const pair = (scale: number) => judgeFrame({ width: 1024, height: 1024, boxes: [box(100, 300, 300), box(600, 300, 300)], meshCount: 2, outside: 0, faces: 2, scale, strict: true });
    expect(pair(2.9)).toEqual({ kind: 'ok' });
    expect(pair(3.1)).toEqual({ kind: 'refused', reason: 'one-small' });
  });
});

let canvases: Array<{ width: number; height: number; draws: number[][] }> = [];
beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  report.mockClear();
  canvases = [];
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 1024, height: 1024, close: vi.fn() })));
  vi.stubGlobal('document', {
    createElement: () => {
      const c = {
        width: 0, height: 0, draws: [] as number[][],
        getContext: () => ({ drawImage: (_b: unknown, ...a: number[]) => { c.draws.push(a); } }),
        toBlob: (cb: (b: Blob) => void) => cb(new Blob(['jpg'])),
      };
      canvases.push(c);
      return c;
    },
  });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.doUnmock(URL_); });

type Seen = { faceLandmarks: unknown[]; facialTransformationMatrixes?: Array<{ data: number[] }> };
const head = (deg: number): Seen => ({ faceLandmarks: [[]], facialTransformationMatrixes: [{ data: turned(deg) }] });
const load = (boxes: (call: number) => Box[], looks: Array<Seen | Error>) => {
  let d = 0;
  let m = 0;
  const makeLandmarker = vi.fn(async () => ({
    detect: () => { const l = looks[Math.min(m, looks.length - 1)]; m += 1; if (l instanceof Error) throw l; return l; },
  }));
  vi.doMock(URL_, () => ({
    FilesetResolver: { forVisionTasks: async () => ({}) },
    FaceDetector: { createFromOptions: async () => ({ detect: () => ({ detections: boxes(d++).map((boundingBox) => ({ boundingBox })) }) }) },
    FaceLandmarker: { createFromOptions: makeLandmarker },
  }));
  return makeLandmarker;
};
const run = async <T,>(p: Promise<T>) => { await vi.advanceTimersByTimeAsync(100); return p; };
const one = () => [box(312, 312, 400)];
const refusedTurned = { kind: 'refused', reason: 'turned' };

describe('frameFacePhoto strict', () => {
  it.each([
    ['facing the camera', [head(5), head(5)], { kind: 'ok' }],
    ['the crop decides, not the whole picture', [head(60), head(5)], { kind: 'ok' }],
    ['turned on the crop', [head(5), head(40)], refusedTurned],
    ['no face points on the crop', [head(0), { faceLandmarks: [] }], refusedTurned],
    ['points but no matrix: not measured, passes', [head(0), { faceLandmarks: [[]] }], { kind: 'ok' }],
    ['the second look throws: passes', [head(0), new Error('out of memory')], { kind: 'unchecked' }],
  ])('%s', async (_n, looks, want) => {
    load(one, looks);
    const { frameFacePhoto } = await import('../faceFrame');
    expect(await run(frameFacePhoto(new Blob(['x']), { strict: true }))).toEqual(want);
  });

  it('looks at a square twice the face, and reports a turn with the fixed tag', async () => {
    load(one, [head(0), head(80)]);
    const { frameFacePhoto } = await import('../faceFrame');
    await run(frameFacePhoto(new Blob(['x']), { strict: true }));
    expect(canvases.at(-1)?.draws[0]).toEqual([115, 115, 819, 819, 0, 0, 819, 819]); // the detector looks at 1000 px of the 1024
    expect((report.mock.calls[0][0] as Error).message).toBe('face_photo2:turned');
  });

  it('without strict a turned head passes, as the screens not moved over yet do today', async () => {
    load(one, [head(80)]);
    const { frameFacePhoto } = await import('../faceFrame');
    expect(await run(frameFacePhoto(new Blob(['x'])))).toEqual({ kind: 'ok' });
  });

  it('a couple act is exempt', async () => {
    load(() => [box(100, 300, 300), box(600, 300, 300)], [{ faceLandmarks: [[], []], facialTransformationMatrixes: [{ data: turned(80) }, { data: turned(80) }] }]);
    const { frameFacePhoto } = await import('../faceFrame');
    expect(await run(frameFacePhoto(new Blob(['x']), { faces: 2, strict: true }))).toEqual({ kind: 'ok' });
  });
});

describe('findFace', () => {
  const photo = (w: number, h: number, orientation = 1) => ({ source: { width: w, height: h } as ImageBitmap, w, h, orientation });

  it('looks over the whole picture and answers the biggest face, without the face points model', async () => {
    const points = load((n) => [[box(100, 100, 100)], [], [box(500, 700, 200)]][n] ?? [], []);
    const { findFace } = await import('../faceFrame');
    // 1000 x 2000: squares at y 0, 500, 1000. The big face is at (600, 1800) of the whole.
    expect(await run(findFace(photo(1000, 2000)))).toEqual({ x: 0.6, y: 0.9 });
    expect(canvases.map((c) => c.draws[0].slice(0, 4))).toEqual([[0, 0, 1000, 1000], [0, 500, 1000, 1000], [0, 1000, 1000, 1000]]);
    expect(points).not.toHaveBeenCalled();
  });
  it.each([['a square photo', photo(800, 800), 1], ['a wide one', photo(1500, 1000), 2]])('%s', async (_n, p, looks) => {
    load(() => [], []);
    const { findFace } = await import('../faceFrame');
    expect(await run(findFace(p))).toBeNull();
    expect(canvases).toHaveLength(looks);
  });
  it('null when the rotation is still to be applied, or the model fails', async () => {
    vi.doMock(URL_, () => { throw new Error('offline'); });
    const { findFace, warmFaceFinder } = await import('../faceFrame');
    expect(() => warmFaceFinder()).not.toThrow();
    expect(await run(findFace(photo(800, 800, 6)))).toBeNull();
    expect(await run(findFace(photo(800, 800)))).toBeNull();
  });
  it('gives up after 1.5 seconds when the model is still loading', async () => {
    vi.doMock(URL_, () => new Promise(() => {}));
    const { findFace } = await import('../faceFrame');
    let got: unknown = 'waiting';
    void findFace(photo(800, 800)).then((v) => { got = v; });
    await vi.advanceTimersByTimeAsync(1499);
    expect(got).toBe('waiting');
    await vi.advanceTimersByTimeAsync(1);
    expect(got).toBeNull();
  });
});
