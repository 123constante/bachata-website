# Brief: Photo uploader always removes the background (release 1)
Brief-version: 2
Branch: claude/cream-uploader
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 6 files, 300 lines
Design: https://claude.ai/artifact/Cd8aP5tLxTAmE7rQ2SbJLB (repo copy: prototype/dancers-cream/ on origin/claude/dancers-cream-draw)

## Goal
Every photo upload except organiser logos saves with the background removed. The person may only move the photo or choose another. After two failed removals the original is accepted.

## What main lacks
- Original accepted only after two failed or timed-out removals, and no Keep original choice and no Skip button -- grep: cutAttempts

## Files
- src/components/profile/FaceUploader.tsx
- src/components/profile/__tests__/FaceUploader.test.tsx
- src/components/profile/__tests__/faceUploaderHarness.ts
- src/modules/dancer-app/screens/photo/PhotoScreen.tsx
- src/modules/dancer-app/screens/photo/posterPhoto.css
- src/modules/dancer-app/screens/photo/__tests__/PhotoScreen.test.tsx

## Source of truth (owner approved, FROZEN)
- Branch origin/claude/dancers-cream-draw holds prototype/dancers-cream/: screens/{Signup.tsx,Me.tsx,parts.tsx,cream.css}, main.tsx (wiring: order, reasons, demo states) and spec/journey/*.json + *.png (17 cases: exact text, boxes, fonts, colours at 390x844).
- Start with: git fetch origin claude/dancers-cream-draw && git checkout origin/claude/dancers-cream-draw -- prototype/dancers-cream
- The screen files are show-only. Copy the ones you need byte for byte into src/modules/dancer-app/screens/cream/. Do not rewrite them. Several jobs add the same files; identical content merges clean, so never edit them; extra CSS goes in your own css file. Do not commit the prototype folder.
- Real data and saves stay in the existing container files and are passed as props. Build from the spec, not from this text. The real site header and footer stay as today.
- States not drawn (loading, errors, offline) use the one standard design of the screen; no new test pages.
- Run node scripts/check-dancer-area-isolation.mjs early: it limits which files a dancer-area PR may touch.
- No new switch. Undo = revert the PR. HTML entities in JSX, px sizes. Nothing spills sideways at 320 wide. Typed input is never lost on any error.
- Where live code and mockup disagree on behaviour, keep live behaviour and say so in the PR body.

## What to build
1. FaceUploader is shared by the dancer photo screen, sign-up, teacher page, organiser sign-up (person photo), raffle winner step and old-photo sheet. Find every caller first; all must work without edits to raffle-win.
2. Remove the "Keep original" tile and the "Skip, keep my photo as it is" button. Success: preview of the cut-out with "Use this photo", "Move the photo", "Choose another photo"; a bad cut-out is handled by the last two.
3. Removal failure or timeout: the first time offer trying again or another photo; the second failure accepts the original. The count (cutAttempts) survives "Choose another photo" in the same visit.
4. Removal can take up to 55s on old phones: show "Removing the background"; Back or leaving during it must not stick.
5. Words as in spec cases photo-taken and photo-screen-via-come-back-later; the dancer photo screen takes the cream look. Organiser logos use their own upload: confirm and do not touch.

## Do NOT touch
EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, src/modules/raffle-win/**, .env*. Do not edit src/lib/photoCutout.ts, public/photo-cutout/**, PosterSteps.tsx or the me/ screens.

## Prototype checklist
- [ ] Upload photo
- [ ] Removing the background
- [ ] Use this photo
- [ ] Move the photo
- [ ] Choose another photo
- [ ] First failed removal: try again or another
- [ ] Second failure: original accepted
- [ ] No Keep original, no Skip button
End the PR body with a tap table (button | destination | prototype/OLD); any OLD row = not done.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the "You were signed out" path stays, old photo untouched.
- No signal: pick and move still work; save needs a connection; old photo stays up.
- Reload or Back: upload lost means ask again, old photo untouched.
- Second save: Use this photo locked while saving.
- Account type: same uploader for dancer, teacher, DJ, organiser person and raffle winner.
- Off or not loaded: removal that cannot load counts as a failed removal; the daily refusal limit shows as today.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; every changed screen compared with its spec case at 390x844; last commit subject ends with the [worker-done ...] marker.
