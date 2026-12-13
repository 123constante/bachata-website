# Handover: face-photo slice 1 (dt_5d370e06726b)

Branch `claude/face-photo-s1`. Code commit 8994ae5. PR: NOT opened (worker is forbidden `gh api`; owner/orchestrator opens it with the body below).

## Done
- `src/lib/facePhoto.ts`: `judgeFace`, `checkFacePhoto` (never throws), `ovalOutside`; rules/thresholds exactly as brief. Detector and landmarker loaders lazy, cached, reset on failure and on the 8 s timeout; landmarker loads only after rules 1-3 pass. Non-`ok` verdicts report `face_photo:<verdict>` once via `reportClientErrorLazy(..., 'error')`.
- `src/lib/__tests__/facePhoto.test.ts`: 17 tests covering every brief situation. Mutation-checked: removing the report guard, the small rule, the x0 offset, the null-outside rule, or the lazy landmarker each turns a test red.
- `src/lib/featureFlags.ts`: `facePhoto` (VITE_ENABLE_FACE_PHOTO), default OFF.
- `public/mediapipe/models/face_landmarker.task`: real download, 3758596 bytes (matches brief).
- `.gitattributes`: added `*.task binary` (extra one-liner beyond the brief's 4 files) so the CRLF rule can never rewrite the model.
- `cutout.ts` untouched.

## Left / next
- Open the PR with the body below.
- Slice 2+: wire `checkFacePhoto` into upload screens behind `flags.facePhoto`.

## PR body

## Summary
Shared browser-only one-face photo check (`src/lib/facePhoto.ts`), no caller yet, flag `facePhoto` OFF. Self-hosted FaceLandmarker model added. Brief: brief/face-photo-s1 docs/briefs/BRIEF-face-photo-s1.md.

## Verified on real data
- Shapes surveyed: none needed; no DB read or write, no screen. Photo shapes covered by unit tests: 0/1/2 faces, box on each 2% edge, width 0.149/0.15, oval outside null/0.02/0.021, landscape 4000x2000 and portrait 600x900 bitmaps.
- Checks run: vitest facePhoto.test.ts 17/17; vitest src/lib + src/modules/raffle-win 2220 passed; tsc --noEmit 0 errors; eslint on touched files clean; check:knip PASS; check:mojibake clean; npm run lint: 6 links red, all 6 also red on origin/main (pre-existing).
- NOT verified: the real MediaPipe models in a browser on the 178 photos (thresholds taken from the brief); full vitest suite (over 10 min here); preview URL (not fetched, no Vercel token used).

## Phone QA
- Sizes checked: 390x844 not walked; this slice renders nothing (no caller, flag OFF), so no page changes at any size.
- Walked: none; the only public/ change is a model file fetched only when a later slice calls checkFacePhoto.
- Not verified: model loading and timing on a real phone; that comes with the slice that wires the upload screens.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
