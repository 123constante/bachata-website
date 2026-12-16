# Handover: face-photo2 far rule on the dancer photo screen (dt_4fc05e4c9bcf)

Brief: brief/face-photo2-far, docs/briefs/BRIEF-face-photo2-far.md (sha dcb4879). Branch: claude/face-photo2-far.

## Done
- src/lib/faceFrame.ts: judgeFrame and frameFacePhoto take optional `scale` (pixels of the judged picture per
  pixel of the person's own picture, default 1). Both "far" tests (one face, couple) use MIN_SIDE * scale.
- useFaceCheck.ts: frame(make, scale = 1) passes { faces: 1, scale } to frameFacePhoto.
- PhotoScreen.tsx: passes OUTPUT_SIZE / cropRect(decoded.w, decoded.h, view).side, the same view renderOutput draws.
  The uploaded picture is unchanged. Flag off: frame() is never called, nothing changes.
- AvatarUpload, PersonFlow, PhotoStep pass no scale: behaviour unchanged (their suites pass).
- Tests: faceFrame.test.ts (scale 1 = no scale; small source stretched gives far; large source shrunk still zooms;
  couple far) and photoFace2.test.tsx (300px photo refused as far, 4000px zoomed, scale passed = 1024/crop side).
  6 of the new/changed tests fail on the unfixed code, all pass on the fix.

## Checks (on 7ac498e)
- vitest: faceFrame + dancer photo screen (9 files, 197 tests) and profile/onboarding/raffle face suites (19 files, 286) pass.
- tsc --noEmit -p .: 0 errors (whole project).
- check:mojibake: clean. /code-review (low): no findings.
- npm run lint: 34 of 40 links green; the 6 red links (onboarding-write-doors, no-social-word, lint:architecture,
  rpc-typing, wallclock-brand, journey-grid) fail identically on origin/main, none touch these files.
- Browser walk 390x844, VITE_ENABLE_FACE_PHOTO2=true, real MediaPipe detector, 300px and 3000px pictures: Next answers
  with the refused card, no upload, no page errors, no horizontal scroll (300-after-next.png, 3000-after-next.png).

## Not verified
- The far / zoom answer with a REAL face photo in a browser (no face image in the sandbox; synthetic pictures give "none").
  Owner phone check: a small selfie (e.g. 400px) with a face far away should now say "too far away".
- tsc run on 7ac498e: 0 errors in branch files.
- PR not opened: the routine forbids gh api and gh pr is refused here; the branch is pushed for the orchestrator.
- Vercel preview URL: VERCEL_TOKEN is set but api.vercel.com is blocked by this environment's network policy; take the preview URL from the Vercel check on the PR.
- Prod shape survey: not run; this change reads no database data (picture sizes only).

## Next
- Open the PR from claude/face-photo2-far with docs/handover/face-photo2-far/PR_BODY.md as the body.

# Review fix (dt_598ab8e0e422, brief/face-photo2-far-fix, review BLOCK docs/review/3408-r1.md)

## Done
- PhotoScreen.tsx: scale = Math.max(1, OUTPUT_SIZE / cropRect(...).side). Large photos keep main's rule (the zoom
  square, cut from the 1024 output and saved as is, is at least 200px); small photos still get "far" on own pixels.
- faceFrame.ts (shared cause, outside the brief's 3 files): judgeFrame clamps scale to at least 1 too, so no caller can
  lower the 200px floor.
- Tests: faceFrame.test.ts large-source rows now refuse far (side 120, side 52) and zoom at side 200;
  photoFace2.test.tsx 4000px expects scale 1; new test: 4000px photo, tiny face (52px square) is refused far and no
  zoom square under 200 is produced. 4 tests fail on the unfixed head 23a2c09, all pass on the fix.

## Checks
- vitest: faceFrame + dancer photo + profile + onboarding (23 files, 567 tests) pass.
- tsc -p tsconfig.app.json --noEmit: 0 errors in branch files. check:mojibake clean.

## Not verified
- No browser re-walk for this fix (a one-number change, no UI change); no real face photo in the sandbox.
- PR #3408 body not edited (gh is refused here); the updated body is docs/handover/face-photo2-far/PR_BODY.md.
- CI checks per job: not read (gh api forbidden by the routine).
