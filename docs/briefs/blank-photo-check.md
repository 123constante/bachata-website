# Brief: Reject blank profile photos inside uploadToR2
Brief-version: 2
Branch: claude/blank-photo-check
Lane: careful, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 3 files, ~130 lines

## Goal
Owner words (2026-12-01): "Different: check INSIDE src/lib/uploadToR2.ts". A flat or near-empty image must be refused before it is stored when the bucket is `avatars`, with the message "That photo looks blank. Choose a photo that shows you." Fails open: if the sampler is null or throws, accept the photo. No flag; no other bucket changes.

## What main lacks
- blankness.ts: isBlankImage check for flat photos -- grep: isBlankImage
- avatars blank-photo refusal in uploadToR2 -- grep: BLANK_PHOTO_MESSAGE

## Files
- src/lib/uploadToR2.ts
- src/lib/blankness.ts (new)
- src/lib/__tests__/blankness.test.ts (new)

## What to build
Reproduce the three files below EXACTLY (already written and reviewed by the planner; tests could not be run locally, so run them and fix only genuine test or type errors). Do not redesign. Rules: luminance spread < 3 on a 32x32 sample = blank; transparent counts as white; sampler null or throw = accept. Use HTML entities, not raw Unicode punctuation, in any JSX (none expected).

### 1. src/lib/blankness.ts (new)
```ts
/**
 * Blank-photo check for profile pictures (owner decision 2026-12-01: reject flat or
 * near-empty images; NO face check). A photo is blank when its brightness barely
 * varies across a 32x32 copy. Measured on the 151 live avatars: the two blank ones
 * scored 0.0 and 0.38; the darkest real photos scored about 10. The cut sits at 3.
 */
export const BLANK_SPREAD_LIMIT = 3;
export const BLANK_PHOTO_MESSAGE = 'That photo looks blank. Choose a photo that shows you.';

const SAMPLE_EDGE = 32;

/** Standard deviation of brightness over RGBA pixels; transparent pixels count as white. */
export const luminanceSpread = (rgba: ArrayLike<number>): number => {
  const n = Math.floor(rgba.length / 4);
  if (n === 0) return 0;
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < n; i += 1) {
    const a = rgba[i * 4 + 3] / 255;
    const y = (0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2]) * a + 255 * (1 - a);
    sum += y;
    sumSq += y * y;
  }
  const mean = sum / n;
  return Math.sqrt(Math.max(0, sumSq / n - mean * mean));
};

/** Returns the pixels of a 32x32 copy, or null when the browser cannot read them. */
export type BlankSampler = (image: Blob) => Promise<ArrayLike<number> | null>;

export const browserSampler: BlankSampler = async (image) => {
  const bitmap = await createImageBitmap(image);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = SAMPLE_EDGE;
    canvas.height = SAMPLE_EDGE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, SAMPLE_EDGE, SAMPLE_EDGE);
    return ctx.getImageData(0, 0, SAMPLE_EDGE, SAMPLE_EDGE).data;
  } finally {
    bitmap.close?.();
  }
};

/** True only when we could read the picture AND it is flat. Any failure to read says false: never blocks someone. */
export const isBlankImage = async (image: Blob, sample: BlankSampler = browserSampler): Promise<boolean> => {
  try {
    const rgba = await sample(image);
    return rgba ? luminanceSpread(rgba) < BLANK_SPREAD_LIMIT : false;
  } catch {
    return false;
  }
};
```

### 2. src/lib/__tests__/blankness.test.ts (new)
```ts
import { beforeEach, describe, expect, it, vi } from 'vitest';

const invoke = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke } } }));

import { BLANK_PHOTO_MESSAGE, isBlankImage, luminanceSpread, type BlankSampler } from './blankness';
import { uploadToR2 } from './uploadToR2';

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

const CASES: Array<[string, ArrayLike<number> | null, boolean]> = [
  ['all black (live blank, spread 0.0)', flat(0, 0, 0), true],
  ['all white', flat(255, 255, 255), true],
  ['flat dark grey (Liliana, live)', flat(40, 40, 40), true],
  ['fully transparent PNG counts as white, so flat', flat(0, 0, 0, 0), true],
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
  it.each(['images', 'events', 'venues', 'teachers'])('%s bucket: a flat image is still allowed', async (bucket) => {
    await expect(uploadToR2(png(), bucket, 'p', { sample: blankSample })).resolves.toContain('media.example');
  });
  it('avatars + a video is never sampled', async () => {
    const sample = vi.fn(blankSample);
    await uploadToR2(new File([new Uint8Array(10)], 'a.mp4', { type: 'video/mp4' }), 'avatars', 'p', { sample });
    expect(sample).not.toHaveBeenCalled();
  });
});
```

### 3. src/lib/uploadToR2.ts (diff)
```diff
diff --git a/src/lib/uploadToR2.ts b/src/lib/uploadToR2.ts
index 7b2a6482e..4987259b6 100644
--- a/src/lib/uploadToR2.ts
+++ b/src/lib/uploadToR2.ts
@@ -1,4 +1,5 @@
 import { supabase } from '@/integrations/supabase/client';
+import { BLANK_PHOTO_MESSAGE, isBlankImage, type BlankSampler } from '@/lib/blankness';
 import { reencodeFlyer, type ReencodeDeps, type ReencodeLimits } from '@/modules/organiser/shared/flyerModel';
 
 /** Proxy-mode caps enforced by `storage-sign-upload` (413 `file_too_large`). */
@@ -63,7 +64,7 @@ export async function uploadToR2(
   file: File | Blob,
   bucket: string,
   _path?: string,
-  opts: { deps?: ReencodeDeps } = {},
+  opts: { deps?: ReencodeDeps; sample?: BlankSampler } = {},
 ): Promise<string> {
   let body: File | Blob = file;
   let contentType = (file as File).type || 'application/octet-stream';
@@ -83,6 +84,11 @@ export async function uploadToR2(
     if (body.size > cap) throw new Error(tooLargeMessage(file.size, false));
   }
 
+  // Profile pictures only: a flat or near-empty image is refused before it is stored (2026-12-01).
+  if (bucket === 'avatars' && contentType.startsWith('image/') && (await isBlankImage(body, opts.sample))) {
+    throw new Error(BLANK_PHOTO_MESSAGE);
+  }
+
   const form = new FormData();
   form.append('bucket', bucket);
   form.append('contentType', contentType);
```

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green (vitest src/lib/__tests__/blankness.test.ts + existing uploadToR2 tests); every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
