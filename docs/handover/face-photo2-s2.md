# Handover: face-photo2-s2 (dt_54e708a3a45d)

Branch `claude/face-photo2-s2`, code commit aff5cad (on origin/main 059259b).

## Done
- INVENTORY coverage: specs 11, 12, 13, 14, 19, 20, 21, 22 built: 8 of 8.
- All brief items 1-4 + tests (one new file, AvatarUpload.facePhoto2.test.tsx).
- tsc run on aff5cad: 0 errors in branch files (0 total in tsconfig.app.json).
- Size: 5 files, ~520 lines changed (brief said 400; the test file is ~255 of them).

## Fix round (brief face-photo2-s2-fix, dt_c6e582e31326, review r1 findings 1-4)
Inventory: fix 1 (old refused file dropped on a failed pick) and fix 4 (tick re-check not a second refusal) touch specs 19, 21, 22 (tick; 21/22 show no "Message us"); fix 2 (Upload Photo 48 high, 6px above the hint) touches 11, 12, 14, 19, 21, 22; fix 3 (empty disc rgba(136,136,136,0.267)) touches 11, 19, 21, 22. Each confirmed after by a jsdom test (style values read from the element, not measured in a browser).
- AvatarUpload.tsx: `refusedRef.current = null` beside `frame.clear()` in checkFrame (refused re-sets it, so tickCouple still re-checks the shown photo); `checkFrame(file, faces, recheck)`, tickCouple passes recheck=true, refusal not counted; button `height: face2 ? 48 : 44`; hint `margin: face2 ? '6px 0 0' : 0`; `DISC = face2 ? rgba(136,136,136,0.267) : rgb(33,33,33)`. facePhoto-only path unchanged (test).
- useFaceRefusal.ts: `refuse(verdict, file, count = true)`.
- Tests: 4 new in AvatarUpload.facePhoto2.test.tsx; 3 of them fail on the unfixed code (checked by stashing the fix), the 4th pins facePhoto-only values.
- tsc run on e519d06: 0 errors in branch files (25 errors in other files of tsconfig.app.json, none touched here). eslint on the 3 touched files: 0 problems. check:mojibake clean. vitest src/components/profile: 109 green.
- Callers of AvatarUpload untouched (next slice). PR #3356 body not edited (no gh api allowed): updated body below.

## Left / next steps
- PR #3356 is open; paste the body below over it (this worker could not edit it).
- Caller slice: gate onBusyChange/disabled on `flags.facePhoto || flags.facePhoto2` in AboutYouScreen, Dancer4Flow, AboutStep; pass `allowCouple` to teacher callers.

## PR body (passes check-pr-real-data-verified and check-pr-phone-qa)

## Summary
Brief face-photo2-s2 (dt_54e708a3a45d): the upload box behind `flags.facePhoto2`. Picks run `frameFacePhoto` before any upload: ok/unchecked upload as picked; zoom shows ZoomConfirm (whole block) and uploads the zoomed .jpg only on "Use this photo"; refused shows the new 102px row with `frameWords`, current photo kept. "We are a couple act" tick (prop `allowCouple`, default false) appears after a `many` refusal and re-checks the same file with faces 2. New rule text + four examples (Yes / Too far / Not a group / Not a drawing). useFaceRefusal made generic. ZoomConfirm: h3 letter-spacing normal; set-state-in-effect fixed (img src set via ref, StrictMode-safe). Switch off: unchanged (inline-snapshot test still green). Both switches on: facePhoto2 wins.

Shared cause named, not fixed (outside brief): AboutYouScreen.tsx:79, Dancer4Flow.tsx:259, AboutStep.tsx:115 pass `onBusyChange`/`disabled` only under `flags.facePhoto`; with facePhoto2 alone a caller could save mid-check or on the zoom step. Caller slice must gate on `flags.facePhoto || flags.facePhoto2`. Flag is off in prod.

## Verified on real data
- Shapes surveyed: dancer_profiles (prod, read-only counts) 336 rows: 145 no photo, 191 with photo (81 jpg, 20 png, 88 webp); both the empty-disc and existing-photo shapes walked.
- Checks run: vitest src/components/profile (109 tests green after the r1 fix round, incl. 4 new tests that pin the four review findings), tsc -p tsconfig.app.json 0 errors in branch files, eslint on the 4 touched source files 0 errors (1 pre-existing fast-refresh warning), check:knip PASS (565 = baseline), check:mojibake clean, /code-review medium one round (1 fixed, 1 named above).
- NOT verified: real MediaPipe framing on real photos (frame check stubbed in the walk); full pre-ship timed out at 580s inside the unit suite (no failures seen before; its FAIL lines are in untouched files from main); Vercel preview not inspected; no /code-review run on the r1 fix round (small diff, 4 targeted tests).
## Phone QA
- Sizes checked: 390x844 (harness card 342 wide, same as specs)
- Walked: spec 11 before picking (card 258 tall), 12 saved, 13 zoom, 14 refused far with old photo kept, 19 many + tick (card 432, tick 44 tall), 20 couple zoom (card 368, h3 letter-spacing normal), 21 one-small, 22 too-many; no horizontal scroll; no console errors.
- Not verified: the r1 fix round (48px button, 6px hint margin, grey disc) was not re-walked in a browser: checked in jsdom only; a real phone; dark/light tone on the real caller screens; the file picker re-opening after "Choose another photo" on iOS Safari.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBwJLgjwQHuTaXDLXX
