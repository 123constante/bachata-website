import { beforeEach, describe, expect, it, vi } from 'vitest';

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke } } }));

import { BLANK_PHOTO_MESSAGE, isBlankImage, luminanceSpread, type BlankSampler } from '../blankness';
import { uploadToR2 } from '../uploadToR2';

const flat = (r: number, g: number, b: number, a = 255, n = 1024) => {
  const px = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i += 1) px.set([r, g, b, a], i * 4);
  return px;
};
/** Two-tone picture: half dark, half light, `gap` apart in brightness. */
const twoTone = (dark: number, gap: number, n = 1024) => {
  const px = flat(dark, dark, dark, 255, n);
  for (let i = n / 2; i < n; i += 1) px.set([dark + gap, dark + gap, dark + gap, 255], i * 4);
  return px;
};

/** White logo on transparent PNG: half white opaque, half fully transparent. */
const whiteLogo = (n = 1024) => {
  const px = flat(0, 0, 0, 0, n);
  for (let i = 0; i < n / 2; i += 1) px.set([255, 255, 255, 255], i * 4);
  return px;
};

const CASES: Array<[string, ArrayLike<number> | null, boolean]> = [
  ['all black (live blank, spread 0.0)', flat(0, 0, 0), true],
  ['all white', flat(255, 255, 255), true],
  ['flat dark grey (Liliana, live)', flat(40, 40, 40), true],
  ['fully transparent PNG counts as white, so flat', flat(0, 0, 0, 0), true],
  ['white logo on transparent PNG is accepted', whiteLogo(), false],
  ['no pixels at all', new Uint8ClampedArray(0), true],
  ['dark real photo, spread about 10', twoTone(20, 20), false],
  ['normal photo, high spread', twoTone(30, 160), false],
  ['canvas unavailable: sampler returns null, photo accepted', null, false],
];

describe('isBlankImage x picture shape', () => {
  it.each(CASES)('%s', async (_n, pixels, blank) => {
    const sample: BlankSampler = async () => pixels;
    expect(await isBlankImage(new Blob(['x']), sample)).toBe(blank);
  });
  it('a sampler that throws never blocks', async () => {
    const sample: BlankSampler = async () => { throw new Error('decode failed'); };
    expect(await isBlankImage(new Blob(['x']), sample)).toBe(false);
  });
  it('spread of a half/half picture is the half gap', () => {
    expect(luminanceSpread(twoTone(0, 100))).toBeCloseTo(50, 0);
  });
});

describe('uploadToR2 refuses blank profile pictures only', () => {
  const png = () => new File([new Uint8Array(10)], 'a.png', { type: 'image/png' });
  const blankSample: BlankSampler = async () => flat(0, 0, 0);
  beforeEach(() => {
    invoke.mockReset();
    invoke.mockResolvedValue({ data: { ok: true, publicUrl: 'https://media.example/x.png' }, error: null });
  });
  it('avatars + blank: refused with the plain line, nothing uploaded', async () => {
    const err = await uploadToR2(png(), 'avatars', 'p', { sample: blankSample }).catch((e) => e);
    expect((err as Error).message).toBe(BLANK_PHOTO_MESSAGE);
    expect(invoke).not.toHaveBeenCalled();
  });
  it('avatars + real photo: uploaded', async () => {
    await expect(uploadToR2(png(), 'avatars', 'p', { sample: async () => twoTone(30, 160) })).resolves.toContain('media.example');
    expect(invoke).toHaveBeenCalledTimes(1);
  });
  it('no sampler injected (jsdom has no createImageBitmap): fails open, upload goes ahead', async () => {
    await expect(uploadToR2(png(), 'avatars')).resolves.toContain('media.example');
    expect(invoke).toHaveBeenCalledTimes(1);
  });
  it.each(['images', 'events', 'venues', 'teachers'])('%s bucket: a flat image is still allowed', async (bucket) => {
    await expect(uploadToR2(png(), bucket, 'p', { sample: blankSample })).resolves.toContain('media.example');
  });
  it('avatars + a video is never sampled', async () => {
    const sample = vi.fn(blankSample);
    await uploadToR2(new File([new Uint8Array(10)], 'a.mp4', { type: 'video/mp4' }), 'avatars', 'p', { sample });
    expect(sample).not.toHaveBeenCalled();
  });
});
