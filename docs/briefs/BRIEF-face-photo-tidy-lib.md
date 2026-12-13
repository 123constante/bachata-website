# BRIEF face-photo tidy A: one model loader, one refusal type

Size: 4 files, 80 lines. New branch from origin/main. Cleanup only: behaviour must NOT change, with the switch on or off.

## What main lacks
`git grep -n "isFaceRefusal" origin/main -- src` returns nothing.

## Files
- `src/lib/facePhoto.ts`
- `src/modules/raffle-win/profile/cutout.ts`
- `src/modules/dancer-app/screens/photo/useFaceCheck.ts`
- `src/components/profile/FacePhotoParts.tsx`

## Do
1. `cutout.ts` and `facePhoto.ts` each load `vision_bundle.mjs` and `FilesetResolver` from `/mediapipe/0.10.14`. Keep ONE copy in `facePhoto.ts`: export the loader, the base path and the `Box` type, and make `cutout.ts` `load()` use them. Do not change `hasFace` or `loadFace`. Do not add any new module to the first-load graph: the lazy loading stays lazy.
2. Move the type `FaceRefusalVerdict` to `facePhoto.ts` next to `FaceVerdict` and export `isFaceRefusal(v): v is FaceRefusalVerdict`. `FacePhotoParts.tsx` imports the type from there and re-exports it (other files import it from `FacePhotoParts` and are not in scope).
3. `useFaceCheck.ts`: drop the `export` keyword on `CropRefusal` and `JudgeResult`, and use `isFaceRefusal` where it tests for a refusal.

## Done when
`npx vitest run` passes for the face-photo, cutout and photo screen tests, `npx tsc --noEmit` is clean for these files, `npm run lint` chain passes. PR body from the template, with "## Verified" and "## Not verified".
