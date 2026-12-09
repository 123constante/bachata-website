# BRIEF: raffle-cutout-no-bounce fix1 (PR #2945, branch claude/raffle-cutout-no-bounce)

Repo: 123constante/bachata-website. Work on the EXISTING branch `claude/raffle-cutout-no-bounce` (head 5e8dbbd2e). Do not open a new PR. Max 2 files. Flag VITE_ENABLE_RAFFLE_PHOTO_CUTOUT stays OFF; featureFlags.ts untouched.

Size: 2 files, 30 lines

## Why
Independent review of #2945: FIX FIRST. `src/modules/raffle-win/profile/cutout.ts` line ~33 `load()` still builds the FaceDetector from `${MODEL_BASE}/face_detector/.../blaze_face_short_range.tflite` on storage.googleapis.com. Prod CSP (`app/csp.ts`) connect-src has no googleapis host, so the fetch is blocked, `createFromOptions` rejects, and `cutOutPerson` always returns null. With the flag on the cut-out would never work.

## Do
1. In `cutout.ts` use the already self-hosted constant `FACE_MODEL = '/mediapipe/models/blaze_face_short_range.tflite'` (defined ~line 91, used by `loadFace`) for the FaceDetector in `load()`. Delete `MODEL_BASE` (line ~9) if nothing else uses it. Move `FACE_MODEL` above its first use if needed.
2. Fix the header comment (lines 2-3): it says the face model still comes from the CDN; nothing loads from a CDN now.
3. In `src/modules/raffle-win/profile/__tests__/cutoutNoReload.test.ts` change the comment "Mirrors main.tsx" to name the real prod handler `app/entry.client.tsx`. Optionally add an assertion that `cutout.ts` source contains no `storage.googleapis.com` or `jsdelivr` string.

## Rules
Run only the unit test file for this change if you can run tests; otherwise state not run. Commit message ends with `[worker-done]`. Stop after the push and report.
