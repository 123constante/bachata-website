import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hasFace } from '../cutout';

beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('createImageBitmap', vi.fn(async () => ({}))); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('hasFace', () => {
  it('null when the loader fails', async () => {
    // import() of the CDN URL fails in node/vitest
    const p = hasFace(new Blob(['x']));
    await vi.advanceTimersByTimeAsync(100);
    expect(await p).toBeNull();
  });
  it('null after 8 seconds when nothing answers', async () => {
    vi.stubGlobal('createImageBitmap', vi.fn(() => new Promise(() => {})));
    const p = hasFace(new Blob(['x']));
    await vi.advanceTimersByTimeAsync(8001);
    expect(await p).toBeNull();
  });
});
