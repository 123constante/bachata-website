# Handover: face-photo2 s0 (dt_61fcf6e1bbd6)

## Done
- Branch `claude/face-photo2-s0`, code commit 94145fb. Built to the brief; files: src/lib/faceFrame.ts, src/lib/__tests__/faceFrame.test.ts, src/lib/featureFlags.ts, src/lib/facePhoto.ts, scripts/flag-expiry.json (new flag needs a date: 2026-12-30).

## Left / needs owner
- **PR not opened**: this worker is barred from gh api, and gh pr is refused in this sandbox. Open it from the branch with the body below (both PR-body checkers exit 0 on it).
- Vercel preview URL not collected (no VERCEL_TOKEN used): needs owner. No UI changed, so no Phone QA section.
- `npm run lint` chain is red on files this PR does not touch (raffleApi/guestListApi write-RPC guard, Social-word, RPC-typing); not investigated.

## Next
- Slice s1: call `frameFacePhoto` behind `flags.facePhoto2` and draw the zoom confirm (design artifact T7W4B2WsR8xE1KvZSaiuJ8).

## PR body
## What
face-photo2 slice s0 (brief docs/briefs/BRIEF-face-photo2-s0.md on brief/face-photo2-s0, sha 40424ab). New `src/lib/faceFrame.ts`: `judgeFrame` (pure ok / zoom+square / refused) and `frameFacePhoto` (never throws; unchecked on load failure, throw or 8 s). New switch `facePhoto2` (VITE_ENABLE_FACE_PHOTO2, expiry 2026-12-30 in scripts/flag-expiry.json). `facePhoto.ts`: exports only (cached, vision, detector, draw, LANDMARKER_MODEL), comment reworded; `checkFacePhoto` unchanged. No callers, no screen change.

Judgement calls: an oval off the original refuses `cut` for couples too (brief names it for one face only); a couple where the mesh sees two people but the detector one box refuses `one-small`; zoom `width`/`height` are the original's dimensions. Oval-off-picture uses a new `ovalOffPicture` (the existing `ovalOutside` measures the centre square, not the picture).

## Verified on real data
- Shapes surveyed: none needed: pure image function with no database reads and no callers; shapes covered are image geometry (portrait, landscape, square, faces at each edge, 1 to 3 people).
- Checks run: vitest faceFrame + facePhoto 57/57; tsc on 94145fb: 0 errors in branch files; eslint on the 4 touched source files clean; check-flag-expiry passes; check:mojibake clean.
- NOT verified: real MediaPipe on real photos (mocked bundle only); npm run lint chain is red on main-side files not touched here (raffle/guest-list RPC guard, Social-word, RPC-typing); PR checks not seen from this worker.
