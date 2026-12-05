import { describe, expect, it } from 'vitest';
import { isOptionalAssetPreloadError, withOptionalAssetLoad } from '../staleChunk';

describe('isOptionalAssetPreloadError', () => {
  it('is true for a mediapipe URL error while its load is in flight', async () => {
    const payload = new Error(
      'Failed to fetch dynamically imported module: https://x.test/mediapipe/0.10.14/vision_bundle.mjs',
    );
    let seen: boolean | null = null;
    await withOptionalAssetLoad(async () => {
      seen = isOptionalAssetPreloadError({ payload });
    });
    expect(seen).toBe(true);
  });
  it('is false for a normal chunk error', () => {
    const payload = new Error('Failed to fetch dynamically imported module: https://x.test/assets/Home-abc.js');
    expect(isOptionalAssetPreloadError({ payload })).toBe(false);
  });
  it('is false when payload is missing', () => {
    expect(isOptionalAssetPreloadError({})).toBe(false);
    expect(isOptionalAssetPreloadError(null)).toBe(false);
    expect(isOptionalAssetPreloadError(undefined)).toBe(false);
  });
});

describe('withOptionalAssetLoad (Safari: no URL in message)', () => {
  const safari = { payload: new Error('Importing a module script failed.') };
  it('is true for a URL-less message while a load is in flight', async () => {
    let seen: boolean | null = null;
    await withOptionalAssetLoad(async () => {
      seen = isOptionalAssetPreloadError(safari);
    });
    expect(seen).toBe(true);
  });
  it('is false for the same message when nothing is in flight', () => {
    expect(isOptionalAssetPreloadError(safari)).toBe(false);
  });
  it('returns to 0 after resolve and after reject', async () => {
    await withOptionalAssetLoad(async () => 1);
    expect(isOptionalAssetPreloadError(safari)).toBe(false);
    await expect(withOptionalAssetLoad(async () => { throw new Error('x'); })).rejects.toThrow('x');
    expect(isOptionalAssetPreloadError(safari)).toBe(false);
  });
  it('stays >0 until both overlapping loads end', async () => {
    let r1!: () => void;
    let r2!: () => void;
    const a = withOptionalAssetLoad(() => new Promise<void>((r) => { r1 = r; }));
    const b = withOptionalAssetLoad(() => new Promise<void>((r) => { r2 = r; }));
    expect(isOptionalAssetPreloadError(safari)).toBe(true);
    r1(); await a;
    expect(isOptionalAssetPreloadError(safari)).toBe(true);
    r2(); await b;
    expect(isOptionalAssetPreloadError(safari)).toBe(false);
  });
});
