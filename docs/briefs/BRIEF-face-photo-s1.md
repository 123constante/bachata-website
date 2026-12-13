# BRIEF face-photo slice 1: one shared photo face check (no UI)

Size: 4 files, 250 lines
Branch: claude/face-photo-s1 from origin/main. Open one PR. Do not merge. Do not run `gh api`
(read this file with `git fetch origin brief/face-photo-s1 && git show FETCH_HEAD:docs/briefs/BRIEF-face-photo-s1.md`).

## Aim
A browser-only function that says whether a person photo shows one whole face. Nothing calls it in
this slice. Later slices wire it into the upload screens.

Owner-approved design (screens come later): https://claude.ai/artifact/VoskU2C5cdR8TinVGy7XdH

## Files
1. `src/lib/facePhoto.ts` (new)
2. `src/lib/__tests__/facePhoto.test.ts` (new)
3. `src/lib/featureFlags.ts`: add `facePhoto: import.meta.env.VITE_ENABLE_FACE_PHOTO === 'true'`, default OFF,
   with a one-line comment. Follow whatever flag guards the repo runs.
4. `public/mediapipe/models/face_landmarker.task` (new binary, 3758596 bytes), downloaded once from
   `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task`.
   Self-hosted because the site CSP blocks public hosts. If the download is blocked for you, do NOT fake
   the file: ship the rest and say so plainly in the PR body.

## Contract
```ts
export type FaceVerdict = 'ok' | 'none' | 'many' | 'small' | 'cut' | 'unchecked';
export function judgeFace(input: { side: number; boxes: Box[]; outside: number | null }): Exclude<FaceVerdict, 'unchecked'>;
export async function checkFacePhoto(file: Blob): Promise<FaceVerdict>; // never throws
```
`Box` = mediapipe boundingBox `{ originX, originY, width, height }` in pixels of the judged square.

Rules in this exact order (measured on 178 real photos; do not change thresholds):
1. 0 boxes: `none`. More than 1: `many`.
2. The one box leaves the square by more than 2% of `side` on any edge: `cut`.
3. `box.width / side < 0.15`: `small` (exactly 0.15 is ok).
4. `outside === null` (no face outline found): `ok`.
5. `outside > 0.02`: `cut`. Else `ok`.

How to measure (same as the test run):
- `createImageBitmap(file)` (a GIF gives its first frame). Close the bitmap afterwards.
- FaceDetector (`/mediapipe/models/blaze_face_short_range.tflite`, default options) on the CENTRE SQUARE of the
  picture drawn to a canvas of `min(shortSide, 1000)` px. `side` = that canvas size.
- Only if rules 1-3 pass: FaceLandmarker (`face_landmarker.task`, `numFaces: 1`) on the WHOLE picture scaled so the
  long side is at most 1600 px. `outside` = how far the face oval leaves the original picture's centre square,
  as a fraction of the square's side:
  `OVAL = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]`;
  with `W,H` = bitmap size, `s = min(W,H)`, `x0 = (W-s)/2`, `y0 = (H-s)/2`, `x = lm[j].x*W - x0`, `y = lm[j].y*H - y0`:
  `outside = max(0, ...OVAL.map(j => max(-x, x - s, -y, y - s) / s))`. No landmarks: `null`.

Loading: copy the pattern of `hasFace` in `src/modules/raffle-win/profile/cutout.ts` (self-hosted
`/mediapipe/0.10.14/`, `withOptionalAssetLoad`, lazy import, cached loader reset on failure or timeout).
Load the landmarker only when it is needed. Do not change `cutout.ts`.

`unchecked`: anything cannot load, throws, or the whole check takes over 8 seconds. The caller will let the
upload through.

Counting: for every verdict other than `ok`, call `reportClientErrorLazy(new Error('face_photo:<verdict>'), 'error')`
once. Fixed tag only: never a file name, user id, message or photo.

## Situations the tests must cover (each one fails if the rule is removed)
- judgeFace: 0, 1, 2 boxes; box just inside and just outside the 2% slack; width 0.149 and 0.15; outside null, 0.02, 0.021.
- checkFacePhoto with a mocked `vision_bundle.mjs` (see `hasFace.test.ts`): ok; loader hangs 8s gives `unchecked`;
  loader failure gives `unchecked` and the next call retries; detector throws; landmarker load fails after a good
  box gives `unchecked`; landmarker not loaded when the box already refuses; report called once, not for `ok`.
- A landscape and a portrait bitmap: the centre square offsets are used.
