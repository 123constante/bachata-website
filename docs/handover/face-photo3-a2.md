# face-photo3 a2 handover (shared uploader on three screens)

PR: #3758 (opened by the bot). Branch: claude/face-photo3-a2.

NOT done: the PR description. `gh pr edit` is refused in cloud sessions and the task forbids gh api, so the bot's text is still there. Paste the text under the line below into #3758 (both description checks exit 0 on it).

Done: all three screens, the raffle cut-out and its flag removed, tests and both browser specs updated.

Left: nothing in the brief. Not seen from here: CI results and the preview URL. No separate /code-review or `npm run pre-ship` was run; the diff was only read through by its author.

tsc run on a1a55da: 0 errors in branch files (0 in the repo). The commit after it is docs only.

---

## Summary
- The old-photo sheet, the organiser sign-up photo step and the raffle winner photo step now use the shared uploader (`src/components/profile/FaceUploader.tsx`), as in the approved drawing (`claude/face-photo3-draw` at 677065ec9).
- The old raffle cut-out is deleted: `cutout.ts`, `PhotoCutoutPreview.tsx`, the `raffleCutout` flag and its tests. The flag was off in production.
- Added to the drawing: sign in returns to the same page including its query; an upload that finishes after Back on the raffle or organiser step is ignored.
- One change of look the drawing does not have: on phones up to 600px high the organiser photo step hides its helper line. Without that the step scrolled by 3px at 320x568 (53px at 130% text) and failed the existing no-scroll walk.

### For the reviewer
- "Not now" and Escape on the sheet with a photo in hand close it. Nothing is uploaded or saved and the old photo stays. That is the drawing's button, but the choice is dropped without a question.
- Signed out while saving on the sheet: it used to close silently. It now says the photo was not saved and offers sign in.
- Raffle failure counts: only `raffle_photo:upload:<network|failed>` is still sent. The shared uploader turns away a wrong file itself and does not tell the page, so `raffle_photo:validate:*` is no longer counted. Signed-out failures are not counted either, as drawn.
- Tests replaced, not loosened to pass: the old files tested the removed buttons, the removed cut-out and upload-on-pick. `photoStep.test.tsx` (raffle and organiser) and the rewritten sheet tests cover the brief's failure list on each screen.
- The raffle failure walk was already stopping before the photo step on main (its fake server lacked `my_profile_missing_v2`). Fixed here.
- About 26 files, over the brief's 12, mostly deleted or replaced tests.

## Verified on real data
- Shapes surveyed: read-only counts on `dancer_profiles.avatar_url`: 407 rows, 150 with no photo, 257 https photos (21 png, 0 heic), 0 blank, 0 other. Both shapes (photo, no photo) are tested on the organiser and raffle steps; the sheet only opens over a photo.
- Checks run: typecheck, production build, knip, dancer-area isolation, mojibake, flag-expiry and e2e spec coverage pass. The gated person walk passes (14 of 14). Unit tests ran in 6 shards: the 3 failures from this change (`bigPhoto.test.tsx`) are fixed. 18 others failed and none is in a file this PR touches: 12 contract tests that need the live database, 5 in `tests/integrityCouldNotRun.test.ts` (TypeScript resolves inside its temp repo here), and 1 timing test in `photoAiCheck.test.ts` that passed when run alone. `npm run lint` is red on 8 links; the same 8 are red on main. `check:bundle-budget` stops because it cannot read the `resolve.alias` block in `vite.config.ts`, which this PR does not touch.
- NOT verified: real sign-in, real upload and real save (all faked here); the face model on a real face; `raffle-photo-failure-walk.spec.ts` against a production build, which its report count needs (on the dev server it passes up to that count, then fails there as its header says).

## Phone QA
- Sizes checked: 390x844 and 320x640 on all three screens, plus 360x640 and 320x568 on the organiser step at 100% and 130% text.
- Walked: start, move the photo, preview and failed upload on each screen (signed out on the sheet), in a browser with a fake server. Nothing spills sideways. At 390x844 every button of the sheet and the organiser step is on screen. The raffle page scrolls, as it sits under the site header and a banner.
- Not verified: a real phone, HEIC from an iPhone, the refused and "try again tomorrow" states in a browser (unit tests only).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBs6bBFFUww7yc8qcm
