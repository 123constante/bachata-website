import { describe, expect, it } from 'vitest';
import { isOptionalAssetPreloadError } from '../staleChunk';

describe('isOptionalAssetPreloadError', () => {
  it('is true for a mediapipe URL error', () => {
    const payload = new Error(
      'Failed to fetch dynamically imported module: https://x.test/mediapipe/0.10.14/vision_bundle.mjs',
    );
    expect(isOptionalAssetPreloadError({ payload })).toBe(true);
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
