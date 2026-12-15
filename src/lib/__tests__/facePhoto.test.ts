import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { judgeFace, ovalOutside, OVAL, type Box } from '../facePhoto';

const URL_ = '/mediapipe/0.10.14/vision_bundle.mjs';
const report = vi.fn();
vi.mock('@/lib/reportClientErrorLazy', () => ({ reportClientErrorLazy: (...a: unknown[]) => report(...a) }));

const box = (originX: number, originY: number, width: number, height = width): Box => ({ originX, originY, width, height });

describe('judgeFace', () => {
  const side = 1000;
  const good = box(300, 300, 400);
  it('0 boxes is none, 2 is many, 1 good box is ok', () => {
    expect(judgeFace({ side, boxes: [], outside: null })).toBe('none');
    expect(judgeFace({ side, boxes: [good, good], outside: null })).toBe('many');
    expect(judgeFace({ side, boxes: [good], outside: null })).toBe('ok');
  });
  it('a box just inside the 2% slack is ok; just outside is cut, on every edge', () => {
    expect(judgeFace({ side, boxes: [box(-20, 300, 400)], outside: null })).toBe('ok');
    expect(judgeFace({ side, boxes: [box(-21, 300, 400)], outside: null })).toBe('cut');
    expect(judgeFace({ side, boxes: [box(300, -21, 400)], outside: null })).toBe('cut');
    expect(judgeFace({ side, boxes: [box(620, 300, 400)], outside: null })).toBe('ok');
    expect(judgeFace({ side, boxes: [box(621, 300, 400)], outside: null })).toBe('cut');
    expect(judgeFace({ side, boxes: [box(300, 621, 400)], outside: null })).toBe('cut');
  });
  it('width 0.149 of the side is small; exactly 0.15 is ok', () => {
    expect(judgeFace({ side, boxes: [box(300, 300, 149)], outside: null })).toBe('small');
    expect(judgeFace({ side, boxes: [box(300, 300, 150)], outside: null })).toBe('ok');
  });
  it('a cut box wins over small', () => {
    expect(judgeFace({ side, boxes: [box(-30, 300, 100)], outside: null })).toBe('cut');
  });
  it('outside null or 0.02 is ok; 0.021 is cut', () => {
    expect(judgeFace({ side, boxes: [good], outside: null })).toBe('ok');
    expect(judgeFace({ side, boxes: [good], outside: 0.02 })).toBe('ok');
    expect(judgeFace({ side, boxes: [good], outside: 0.021 })).toBe('cut');
  });
});

// A face mesh whose oval points are all (x, y) in normalised picture coordinates.
const mesh = (pts: Array<[number, number]>) => {
  const marks = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  OVAL.forEach((j, i) => { const [x, y] = pts[i % pts.length]; marks[j] = { x, y }; });
  return marks;
};

describe('ovalOutside uses the centre square offsets', () => {
  it('landscape 2000x1000: square is x 500..1500', () => {
    // x = 0.24*2000 - 500 = -20 px, left of the square: 20/1000 = 0.02
    expect(ovalOutside(mesh([[0.24, 0.5]]), 2000, 1000)).toBeCloseTo(0.02);
    // x = 0.5*2000 - 500 = 500, inside
    expect(ovalOutside(mesh([[0.5, 0.5]]), 2000, 1000)).toBe(0);
    // right edge: 0.76*2000 - 500 = 1020 -> 0.02 past
    expect(ovalOutside(mesh([[0.76, 0.5]]), 2000, 1000)).toBeCloseTo(0.02);
  });
  it('portrait 1000x2000: square is y 500..1500', () => {
    expect(ovalOutside(mesh([[0.5, 0.235]]), 1000, 2000)).toBeCloseTo(0.03);
    expect(ovalOutside(mesh([[0.5, 0.5]]), 1000, 2000)).toBe(0);
    expect(ovalOutside(mesh([[0.5, 0.765]]), 1000, 2000)).toBeCloseTo(0.03);
  });
  it('no landmarks is null', () => {
    expect(ovalOutside([], 1000, 1000)).toBeNull();
  });
});

// ---- checkFacePhoto with a mocked vision bundle ----
type Canvas = { width: number; height: number; getContext: () => { drawImage: (...a: number[]) => void } };
let canvases: Array<Canvas & { draws: number[][] }> = [];
let bmp = { width: 1000, height: 1000, close: vi.fn() };

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  report.mockClear();
  canvases = [];
  bmp = { width: 1000, height: 1000, close: vi.fn() };
  vi.stubGlobal('createImageBitmap', vi.fn(async () => bmp));
  vi.stubGlobal('document', {
    createElement: () => {
      const c = { width: 0, height: 0, draws: [] as number[][], getContext: () => ({ drawImage: (_b: unknown, ...a: number[]) => { c.draws.push(a); } }) };
      canvases.push(c);
      return c;
    },
  });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.doUnmock(URL_); });

function bundle(opts: { boxes?: Box[]; marks?: Array<{ x: number; y: number }> | null; detectThrows?: boolean; landmarkerFails?: boolean } = {}) {
  const detect = vi.fn(() => {
    if (opts.detectThrows) throw new Error('boom');
    return { detections: (opts.boxes ?? [box(300, 300, 400)]).map((b) => ({ boundingBox: b })) };
  });
  const landmark = vi.fn(() => ({ faceLandmarks: opts.marks === null ? [] : [opts.marks ?? mesh([[0.5, 0.5]])] }));
  const makeLandmarker = vi.fn(async () => {
    if (opts.landmarkerFails) throw new Error('no model');
    return { detect: landmark };
  });
  const mod = {
    FilesetResolver: { forVisionTasks: async () => ({}) },
    FaceDetector: { createFromOptions: async () => ({ detect }) },
    FaceLandmarker: { createFromOptions: makeLandmarker },
  };
  return { mod, detect, landmark, makeLandmarker };
}

async function run(p: Promise<unknown>) {
  await vi.advanceTimersByTimeAsync(100);
  return p;
}

describe('checkFacePhoto', () => {
  it('ok for one whole face; no report; bitmap closed', async () => {
    const b = bundle();
    vi.doMock(URL_, () => b.mod);
    const { checkFacePhoto } = await import('../facePhoto');
    expect(await run(checkFacePhoto(new Blob(['x'])))).toBe('ok');
    expect(report).not.toHaveBeenCalled();
    expect(bmp.close).toHaveBeenCalled();
    expect(b.makeLandmarker).toHaveBeenCalledWith({}, expect.objectContaining({ numFaces: 1 }));
  });
  it('unchecked after 8 seconds when the loader hangs; reported once', async () => {
    vi.doMock(URL_, () => new Promise(() => {}));
    const { checkFacePhoto } = await import('../facePhoto');
    const p = checkFacePhoto(new Blob(['x']));
    await vi.advanceTimersByTimeAsync(8000);
    expect(await p).toBe('unchecked');
    expect(report).toHaveBeenCalledTimes(1);
    expect((report.mock.calls[0][0] as Error).message).toBe('face_photo:unchecked');
    expect(report.mock.calls[0][1]).toBe('error');
  });
  it('a loader failure gives unchecked and the next call retries the load', async () => {
    const b = bundle();
    let calls = 0;
    vi.doMock(URL_, () => {
      calls += 1;
      if (calls === 1) throw new Error('offline');
      return b.mod;
    });
    const { checkFacePhoto } = await import('../facePhoto');
    expect(await run(checkFacePhoto(new Blob(['x'])))).toBe('unchecked');
    expect(await run(checkFacePhoto(new Blob(['x'])))).toBe('ok');
    expect(calls).toBe(2);
  });
  it('the detector throwing gives unchecked and closes the bitmap', async () => {
    const b = bundle({ detectThrows: true });
    vi.doMock(URL_, () => b.mod);
    const { checkFacePhoto } = await import('../facePhoto');
    expect(await run(checkFacePhoto(new Blob(['x'])))).toBe('unchecked');
    expect(bmp.close).toHaveBeenCalled();
  });
  it('landmarker load failing after a good box gives unchecked', async () => {
    const b = bundle({ landmarkerFails: true });
    vi.doMock(URL_, () => b.mod);
    const { checkFacePhoto } = await import('../facePhoto');
    expect(await run(checkFacePhoto(new Blob(['x'])))).toBe('unchecked');
    expect(b.detect).toHaveBeenCalled();
  });
  it('the landmarker is never loaded when the box already refuses; reported once with the fixed tag', async () => {
    const b = bundle({ boxes: [] });
    vi.doMock(URL_, () => b.mod);
    const { checkFacePhoto } = await import('../facePhoto');
    expect(await run(checkFacePhoto(new Blob(['x'])))).toBe('none');
    expect(b.makeLandmarker).not.toHaveBeenCalled();
    expect(report).toHaveBeenCalledTimes(1);
    expect((report.mock.calls[0][0] as Error).message).toBe('face_photo:none');
  });
  it('an oval past the square is cut; no landmarks is ok', async () => {
    const cut = bundle({ marks: mesh([[0.5, 0.5], [0.5, -0.03]]) });
    vi.doMock(URL_, () => cut.mod);
    let m = await import('../facePhoto');
    expect(await run(m.checkFacePhoto(new Blob(['x'])))).toBe('cut');
    vi.resetModules();
    const none = bundle({ marks: null });
    vi.doMock(URL_, () => none.mod);
    m = await import('../facePhoto');
    expect(await run(m.checkFacePhoto(new Blob(['x'])))).toBe('ok');
  });
  it('landscape: detector sees the centre square, landmarker the whole picture capped at 1600', async () => {
    bmp = { width: 4000, height: 2000, close: vi.fn() };
    const b = bundle({ boxes: [box(300, 300, 400)] });
    vi.doMock(URL_, () => b.mod);
    const { checkFacePhoto } = await import('../facePhoto');
    // oval at x = 0.24*4000 - 1000 = -40 px of a 2000 px square: 0.02 -> ok; detector box is ok at side 1000
    b.landmark.mockReturnValue({ faceLandmarks: [mesh([[0.24, 0.5]])] });
    expect(await run(checkFacePhoto(new Blob(['x'])))).toBe('ok');
    expect(canvases[0]).toMatchObject({ width: 1000, height: 1000 });
    expect(canvases[0].draws[0]).toEqual([1000, 0, 2000, 2000, 0, 0, 1000, 1000]);
    expect(canvases[1]).toMatchObject({ width: 1600, height: 800 });
    expect(canvases[1].draws[0]).toEqual([0, 0, 4000, 2000, 0, 0, 1600, 800]);
    b.landmark.mockReturnValue({ faceLandmarks: [mesh([[0.2375, 0.5]])] }); // -50 px: 0.025
    expect(await run(checkFacePhoto(new Blob(['x'])))).toBe('cut');
  });
  it('portrait: the square offset is vertical and a small picture is not upscaled', async () => {
    bmp = { width: 600, height: 900, close: vi.fn() };
    const b = bundle({ boxes: [box(100, 100, 200)] });
    vi.doMock(URL_, () => b.mod);
    const { checkFacePhoto } = await import('../facePhoto');
    expect(await run(checkFacePhoto(new Blob(['x'])))).toBe('ok');
    expect(canvases[0]).toMatchObject({ width: 600, height: 600 });
    expect(canvases[0].draws[0]).toEqual([0, 150, 600, 600, 0, 0, 600, 600]);
    expect(canvases[1].draws[0]).toEqual([0, 0, 600, 900, 0, 0, 600, 900]);
  });
});
