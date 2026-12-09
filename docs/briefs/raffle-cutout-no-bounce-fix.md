Branch: claude/raffle-cutout-no-bounce
Size: 3 files, 60 lines max

# Brief: raffle cut-out FIX (independent review of PR #2945 at 5e8dbbd2e: FIX FIRST)
Brief-version: 1
Repo 123constante/bachata-website. Continue on the existing branch claude/raffle-cutout-no-bounce (PR #2945). Flag VITE_ENABLE_RAFFLE_PHOTO_CUTOUT stays OFF, untouched.

## Finding 1 (HIGH) src/modules/raffle-win/profile/cutout.ts ~9 and ~32-33
load() still fetches its FaceDetector model from https://storage.googleapis.com/mediapipe-models/... (MODEL_BASE). Prod CSP connect-src (app/csp.ts:41) blocks that host, so createFromOptions rejects and the cut-out can never work in prod. The same model is already self-hosted: FACE_MODEL (~line 90) points to /mediapipe/models/blaze_face_short_range.tflite. Fix: use FACE_MODEL in load(), delete MODEL_BASE, and fix the header comment (~lines 2-3) that still says a CDN is used. Make sure NO other URL in this module points off-origin (grep for https://).

## Finding 2 (NIT) src/lib/staleChunk.ts comment
Name the cut-out as an optional asset next to the face detector. Comment only.

## Finding 3 (MEDIUM) PR body
PR #2945 body has 6 "TO FILL" lines (Shapes surveyed, Checks run, NOT verified, Sizes checked, Walked, Not verified). Fill each with real text from ~/.claude/docs/pr-body-template.md style: shapes = the winner photo upload with the flag on, CDN blocked by CSP, tflite fetched same-origin; checks = the touched tests; NOT verified = a real phone upload with the flag on (flag stays off, no walk was done); Phone QA sizes/walked = not applicable, flag off, no screen changes while off. No placeholder text left.

## Do NOT touch
.github/**, .env*, migrations, other flags, the .tflite files, files not named above (plus their tests). Source files over 2 KB: use scripts/safe-edit.py as the repo CLAUDE.md says. Add one test line in cutoutNoReload.test.ts (or a sibling) asserting cutout.ts contains no "storage.googleapis.com"; run it against the unfixed code first to prove it fails.

## Done when
typecheck + lint + touched tests green; one push on the same branch; PR body filled; last commit subject ends with the [worker-done ...] marker from your prompt.
