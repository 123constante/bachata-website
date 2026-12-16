# BRIEF face-photo2 s0: frame function + switch (no screen change)

Size: 4 files, 400 lines
Branch: claude/face-photo2-s0 (from origin/main).
Design: https://claude.ai/artifact/T7W4B2WsR8xE1KvZSaiuJ8 (owner said "build this" 2026-12-16; this slice draws nothing).

## Files
1. NEW `src/lib/faceFrame.ts`.
2. NEW `src/lib/__tests__/faceFrame.test.ts`.
3. `src/lib/featureFlags.ts`: add `facePhoto2: import.meta.env.VITE_ENABLE_FACE_PHOTO2 === 'true'` next to `facePhoto`, one comment line. Follow whatever registry/expiry rule CI asks of a new flag (release + 14 days).
4. `src/lib/facePhoto.ts`: only export what faceFrame needs (vision loader, detector, OVAL, ovalOutside) and reword the "do not change thresholds" comment: it covers the old rule only. `checkFacePhoto` behaviour must not change. No callers in this slice.

## API
```ts
export type FrameRefusal = 'none' | 'many' | 'cut' | 'far' | 'one-small' | 'too-many';
export type Square = { x: number; y: number; side: number }; // pixels of the upright original
export type FrameResult =
  | { kind: 'ok' }                                   // upload the original as picked
  | { kind: 'zoom'; square: Square; width: number; height: number; blob: Blob } // show, upload blob only after confirm
  | { kind: 'refused'; reason: FrameRefusal }
  | { kind: 'unchecked' };                           // load failed, threw, over 8s: let the upload through
export function frameFacePhoto(file: Blob, opts?: { faces?: 1 | 2 }): Promise<FrameResult>; // never throws
export function judgeFrame(input: { width: number; height: number; boxes: Box[]; meshCount: number; outside: number | null; faces: 1 | 2 }): /* the pure decision: ok | zoom+square | refused */;
```

## Detection
- Read with `createImageBitmap(file, { imageOrientation: 'from-image' })`.
- Run the short range detector on the centre square (max 1000px), as facePhoto does. If it finds no face and height > width, run it once more on the TOP square. Boxes are converted back to original pixel coordinates.
- Face mesh with `numFaces: 4` (own cached loader) on the whole image (max 1600px): `meshCount`. The count of people is max(boxes.length, meshCount).

## Rules (exact numbers)
`faces: 1`
- no detector box: `none`. Two or more people: `many`.
- face leaves the ORIGINAL image (oval outside > 0.02): `cut`.
- `ok` when box width / centre-square side >= 0.40 AND the box is inside the centre square (slack 0.02).
- else zoom: side = box.width / 0.5 (face fills 50%), capped at min(width, height); centred on the face, centre moved up by 0.05 x side; clamped inside the image.
- side < 200px: `far`. If the box does not fit inside the square: `cut`.
`faces: 2` (couple act)
- one person: same rules as `faces: 1`. Three or more: `too-many`.
- two: `ok` if both boxes are inside the centre square and each width/side >= 0.25.
- else the zoom square = smallest square holding both heads (union box expanded by 40% of the larger face width each side), capped and clamped as above. If either box width / side < 0.25, or a box does not fit: `one-small`. side < 200px: `far`.

Zoom blob: square crop from the original, JPEG quality 0.9, output side min(side, 1024).
Report refusals and unchecked with `reportClientErrorLazy(new Error('face_photo2:<reason>'), 'error')`: fixed tag only, never a file name or id.

## Tests
Table-driven on `judgeFrame`: every rule above, each boundary (0.40, 0.25, 200px), face near each image edge (square stays inside), portrait and landscape. `frameFacePhoto`: load failure and timeout give `unchecked`. Existing facePhoto tests stay green.
