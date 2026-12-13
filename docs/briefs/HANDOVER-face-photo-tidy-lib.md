# Handover: face-photo tidy A
Done: one vision loader (`loadVisionBundle`, `MP_BASE`, `Box`) in facePhoto.ts, used by cutout.ts `load()`; `FaceRefusalVerdict` + `isFaceRefusal` moved to facePhoto.ts (re-exported from FacePhotoParts); useFaceCheck drops two exports and uses isFaceRefusal.
Left: PR not opened (gh porcelain refused in this worker). Open from claude/face-photo-tidy-lib.
Verified: vitest face/cutout/photo 33 files pass; tsc 0 errors; eslint on the 4 files clean; check:mojibake clean.
Not verified: full `npm run lint` chain, browser walk (no UI change), real-data survey.
