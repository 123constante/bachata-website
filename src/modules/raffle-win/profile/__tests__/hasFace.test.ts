import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const bmp = { close: vi.fn() };
beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  bmp.close.mockClear();
  vi.stubGlobal('createImageBitmap', vi.fn(async () => bmp));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.doUnmock('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs'); });

const URL_ = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';

describe('hasFace', () => {
  it('null after 8 seconds when the loader import hangs forever', async () => {
    vi.doMock(URL_, () => new Promise(() => {}));
    const { hasFace } = await import('../cutout');
    const p = hasFace(new Blob(['x']));
    await vi.advanceTimersByTimeAsync(8000);
    expect(await p).toBeNull();
  });
  it('a loader failure resets so the next call retries the load', async () => {
    const detect = vi.fn(() => ({ detections: [{}] }));
    let calls = 0;
    vi.doMock(URL_, () => {
      calls += 1;
      if (calls === 1) throw new Error('offline');
      return {
        FilesetResolver: { forVisionTasks: async () => ({}) },
        FaceDetector: { createFromOptions: async () => ({ detect }) },
      };
    });
    const { hasFace } = await import('../cutout');
    const first = hasFace(new Blob(['x']));
    await vi.advanceTimersByTimeAsync(100);
    expect(await first).toBeNull();
    const second = hasFace(new Blob(['x']));
    await vi.advanceTimersByTimeAsync(100);
    expect(await second).toBe(true);
    expect(calls).toBe(2);
    expect(bmp.close).toHaveBeenCalled();
  });
});
