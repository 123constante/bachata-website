// @vitest-environment jsdom
/** The background cut-out: how it ends (never a reload, never a throw), and what its mask keeps. */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ report: vi.fn() }));
vi.mock('@/lib/clientErrorReporter', () => ({ default: h.report }));
import { isOptionalAssetPreloadError } from '@/lib/staleChunk';
import { cutOutPhoto } from '../photoCutout';

class FakeWorker {
  static made: FakeWorker[] = [];
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: ((e: { preventDefault(): void }) => void) | null = null;
  onmessageerror: (() => void) | null = null;
  postMessage = vi.fn();
  terminate = vi.fn();
  constructor(public url: string, public options?: unknown) { FakeWorker.made.push(this); }
  say(data: unknown) { this.onmessage?.({ data }); }
}
const last = () => FakeWorker.made[FakeWorker.made.length - 1];
const photo = new Blob(['photo'], { type: 'image/jpeg' });
const tags = () => h.report.mock.calls.map(([e, kind]) => [(e as Error).message, kind]);
const settled = async () => { for (let i = 0; i < 20; i += 1) await vi.advanceTimersByTimeAsync(0); };

beforeEach(() => {
  vi.useFakeTimers();
  FakeWorker.made = [];
  h.report.mockReset();
  vi.stubGlobal('Worker', FakeWorker);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('cutOutPhoto', () => {
  it('hands the photo to a classic same-origin worker, answers with its cut-out and ends it', async () => {
    const p = cutOutPhoto(photo);
    expect([last().url, last().options]).toEqual(['/photo-cutout/worker.js', undefined]);
    expect(last().postMessage).toHaveBeenCalledWith({ photo });
    const cut = new Blob(['cut']);
    last().say({ type: 'ready' });
    last().say({ type: 'done', photo: cut });
    expect(await p).toBe(cut);
    expect(last().terminate).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(tags()).toEqual([]);
  });

  it.each<[string, (w: FakeWorker) => void]>([
    ['the model does not load, or memory runs out', (w) => w.say({ type: 'failed' })],
    ['almost nothing is left', (w) => { w.say({ type: 'ready' }); w.say({ type: 'done', photo: null }); }],
    ['the worker dies', (w) => w.onerror?.({ preventDefault: () => undefined })],
    ['its answer cannot be read', (w) => w.onmessageerror?.()],
  ])('%s: null, counted, worker ended, and the next call starts fresh', async (_n, end) => {
    const p = cutOutPhoto(photo);
    end(last());
    expect(await p).toBeNull();
    expect(last().terminate).toHaveBeenCalledTimes(1);
    await settled();
    expect(tags()).toEqual([['face_photo2:cut_failed', 'error']]);
    const again = cutOutPhoto(photo);
    expect(FakeWorker.made).toHaveLength(2);
    const cut = new Blob(['cut']);
    last().say({ type: 'done', photo: cut });
    expect(await again).toBe(cut);
  });

  it('no Worker in this browser: null, counted', async () => {
    vi.stubGlobal('Worker', undefined);
    expect(await cutOutPhoto(photo)).toBeNull();
    await settled();
    expect(tags()).toEqual([['face_photo2:cut_failed', 'error']]);
  });

  it('loading gets 45 s, then null, counted as slow', async () => {
    const done = vi.fn();
    void cutOutPhoto(photo).then(done);
    await vi.advanceTimersByTimeAsync(44_999);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toHaveBeenCalledWith(null);
    expect(last().terminate).toHaveBeenCalledTimes(1);
    await settled();
    expect(tags()).toEqual([['face_photo2:cut_slow', 'error']]);
  });

  it('the cutting gets 10 s from the moment the model is ready, however long loading took', async () => {
    const done = vi.fn();
    void cutOutPhoto(photo).then(done);
    await vi.advanceTimersByTimeAsync(44_000);
    last().say({ type: 'ready' });
    await vi.advanceTimersByTimeAsync(9_999);
    expect(done).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toHaveBeenCalledWith(null);
    await settled();
    expect(tags()).toEqual([['face_photo2:cut_slow', 'error']]);
  });

  it('a Skip ends the worker at once and is not counted; a late answer changes nothing', async () => {
    const stop = new AbortController();
    const p = cutOutPhoto(photo, stop.signal);
    stop.abort();
    expect(last().terminate).toHaveBeenCalledTimes(1);
    last().say({ type: 'done', photo: new Blob(['late']) });
    expect(await p).toBeNull();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(tags()).toEqual([]);
  });

  it('stopped before it starts: no worker, so no download', async () => {
    const stop = new AbortController();
    stop.abort();
    expect(await cutOutPhoto(photo, stop.signal)).toBeNull();
    expect(FakeWorker.made).toHaveLength(0);
  });
});

describe('never a page reload (P309)', () => {
  it('counting a failure loads its chunk as optional, so a failed load cannot reload the page', async () => {
    const p = cutOutPhoto(photo);
    expect(isOptionalAssetPreloadError(null)).toBe(false);
    last().say({ type: 'failed' });
    // The chunk is loading now: app/entry.client.tsx asks exactly this before it reloads.
    expect(isOptionalAssetPreloadError(null)).toBe(true);
    expect(await p).toBeNull();
    await settled();
    expect(isOptionalAssetPreloadError(null)).toBe(false);
  });

  it('no cut-out file names another site, builds code from text, or reloads', () => {
    for (const file of ['src/lib/photoCutout.ts', 'public/photo-cutout/worker.js']) {
      const src = readFileSync(file, 'utf8');
      expect(src).not.toMatch(/https?:\/\/|['"]\/\/|\beval\(|new Function|location\./);
    }
  });
});

/* ---------- the worker's own rules, run from the file the browser gets ---------- */
type Rules = {
  fit(w: number, h: number, max: number): { w: number; h: number };
  alphaFrom(background: Float32Array): Uint8ClampedArray;
  dropSpecks(alpha: Uint8ClampedArray, w: number, h: number): number;
};
type Reply = { type: string; photo?: unknown };
const workerFile = (extra: object = {}, change = (src: string) => src) => {
  const self: { onmessage?: (e: object) => Promise<void>; postMessage: (m: Reply) => void } = { postMessage: vi.fn() };
  const ctx = vm.createContext({ self, ...extra });
  vm.runInContext(change(readFileSync('public/photo-cutout/worker.js', 'utf8')), ctx);
  return { rules: ctx as unknown as Rules, self };
};
/** One digit per pixel: 9 solid, 1-4 soft, 0 clear. */
const picture = (rows: string[]) => Uint8ClampedArray.from(rows.join(''), (c) => (c === '9' ? 255 : Number(c) * 20));
const kept = (alpha: Uint8ClampedArray, w: number) =>
  (Array.from(alpha, (a) => (a === 255 ? '9' : String(a / 20))).join('').match(new RegExp(`.{${w}}`, 'g')) ?? []);

describe('the worker', () => {
  const { rules } = workerFile();

  it('shrinks to the longest side, keeps the shape and never grows a photo', () => {
    expect(rules.fit(3000, 4000, 1024)).toEqual({ w: 768, h: 1024 });
    expect(rules.fit(300, 200, 1024)).toEqual({ w: 300, h: 200 });
  });

  it('gives a soft edge, not a hard one', () => {
    expect([...rules.alphaFrom(Float32Array.from([1, 0.8, 0.5, 0.2, 0]))]).toEqual([0, 0, 128, 255, 255]);
  });

  it('drops a speck and its soft edge, keeps the person and theirs', () => {
    const a = picture(['1999100011', '2999200191', '1999100011']);
    expect(rules.dropSpecks(a, 10, 3)).toBeCloseTo(9 / 30);
    expect(kept(a, 10)).toEqual(['1999100000', '2999200000', '1999100000']);
  });

  it('keeps both people of a couple photo, down to a fifth of the bigger one', () => {
    const a = picture(['9999900090', '9999900090', '0000000000', '0000000009']);
    expect(rules.dropSpecks(a, 10, 4)).toBeCloseTo(12 / 40);
    expect(kept(a, 10)).toEqual(['9999900090', '9999900090', '0000000000', '0000000000']);
  });

  it('a region does not carry on round the side of the picture', () => {
    const a = picture(['0000999999', '9000000000']);
    rules.dropSpecks(a, 10, 2);
    expect(kept(a, 10)).toEqual(['0000999999', '0000000000']);
  });

  it('an empty mask keeps nothing', () => {
    expect(rules.dropSpecks(picture(['0110', '0000']), 4, 2)).toBe(0);
  });

  it('without OffscreenCanvas it says failed, before any download', async () => {
    const { self } = workerFile();
    await self.onmessage?.({ data: { photo } });
    expect(self.postMessage).toHaveBeenCalledTimes(1);
    expect(self.postMessage).toHaveBeenCalledWith({ type: 'failed' });
  });

  it('a bundle that does not load says failed', async () => {
    const { self } = workerFile({ OffscreenCanvas: class {} }); // import() is not available in this context: it rejects
    await self.onmessage?.({ data: { photo } });
    expect(self.postMessage).toHaveBeenCalledWith({ type: 'failed' });
  });

  it('tries the CPU, then the GPU, each with its own canvas (Chrome on an iPhone gets none from MediaPipe in a worker)', async () => {
    class OffscreenCanvas {}
    const make = vi.fn(async (_files: unknown, _options: { canvas: unknown; baseOptions: { delegate: string } }): Promise<unknown> => { throw new Error('no'); });
    const bundle = { FilesetResolver: { forVisionTasks: async () => ({}) }, ImageSegmenter: { createFromOptions: make } };
    const { self } = workerFile({ OffscreenCanvas, fakeImport: async () => bundle }, (src) => src.replace('import(BUNDLE)', 'fakeImport(BUNDLE)'));
    await self.onmessage?.({ data: { photo } });
    expect(make.mock.calls.map(([, o]) => o.baseOptions.delegate)).toEqual(['CPU', 'GPU']);
    for (const [, o] of make.mock.calls) expect(o.canvas).toBeInstanceOf(OffscreenCanvas);
    expect(self.postMessage).toHaveBeenCalledWith({ type: 'failed' });
  });

  it('leaves the background see-through, in a type that can hold it', () => {
    const src = readFileSync('public/photo-cutout/worker.js', 'utf8');
    expect(src).not.toMatch(/fillRect|image\/jpeg/);
    expect(src).toContain("convertToBlob({ type: 'image/webp'");
  });

  it('the files it loads are in public/', () => {
    const src = readFileSync('public/photo-cutout/worker.js', 'utf8');
    const paths = [...src.matchAll(/'(\/mediapipe\/[^']+\.\w{3,})'/g)].map((m) => m[1]);
    expect(paths).toHaveLength(2);
    for (const p of paths) expect(readFileSync(`public${p}`).length).toBeGreaterThan(100_000);
  });
});
