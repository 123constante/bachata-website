# Brief: finish the photo ask at sign-in (fix round for website#4015)
Brief-version: 2
Branch: claude/cream2-signin
Fix-of: #4015
Lane: careful, Opus. Repo 123constante/bachata-website. Same PR.
Size: 12 files, 700 lines (mostly tests)

## Read first
- docs/handover/cream2-signin.md on the branch (done / left / decisions).
- The original brief still applies: git fetch origin brief/cream2-signin, then git show FETCH_HEAD:docs/briefs/cream2-signin.md
- Never run gh api. Plain git only.

## Decisions (orchestrator, final)
1. The two new lines in scripts/dancer-area-isolation-allowlist.json (signinPhotoAsk.ts, OldPhotoSheet.tsx) are accepted.
2. P987 "Choose another photo" on "Move the photo": keep only if the release 1 spec case for that step (origin/claude/dancers-cream-draw:prototype/dancers-cream/spec/) shows that button. If the case shows one button, revert that change and say so in the PR body.
3. src/modules/raffle-win/profile/PhotoStep.tsx is live (RaffleWin page, WinnerFlow, ProfileSteps). The "do not touch raffle-win" rule is lifted for that ONE file and its test: its send() must note the background with notePhotoBackground before the url is used, same rule as the other senders (never blocks or fails the upload).
4. "Carry on" and "Not now" going to "/" when the target would send the person back: accepted.
5. The "no ask" list in the handover: accepted.

## Left to do
- Every item under "Left" in the handover: tests (ask table, AuthCallback matrix, three screens and every button, no double tap on "Not now", offline and failed send, upload notes in all senders, P988, P989, old-photo sheet suppressed).
- docs/design/cream2-signin/INVENTORY.md at full coverage, if the isolation check accepts the folder.
- Browser walk at 390x844 and 320 of all three screens and the photo step, each compared with its spec case. Check posterPhoto.css and posterFonts.css do not change the drawn sizes.
- Read-only shape survey. Check the three database functions against admin branch claude/cream2-db (admin PR #3952; not yet applied to production, so absent functions there are expected).
- Bring the branch up to date with origin/main, run every CI job step that applies, fix the red gate, and replace the PR body (gh pr edit 4015 --body-file; if refused, commit it as docs/handover/cream2-signin-pr-body.md). The body needs the tap table, six situations, build rules 1 to 7, "## Verified on real data", "## Phone QA", preview URL.

## Do NOT touch
EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, workflows, the rest of src/modules/raffle-win/**, src/lib/photoCutout.ts, public/photo-cutout/**, .env*. No migrations.

## Done when
One push; PR checks that can be run locally all pass; PR body complete; last commit subject ends with the [worker-done ...] marker.

## What main lacks
- changes: tests, walk and the raffle-win background note for the sign-in photo ask -- grep: photoAskLanding

## Files
src/lib/signinPhotoAsk.ts
src/pages/AuthCallback.tsx
src/lib/resumeOnSignIn.ts
src/modules/dancer-app/screens/photo/**
src/components/profile/FaceUploader.tsx
src/components/profile/AvatarUpload.tsx
src/components/profile/OldPhotoSheet.tsx
src/modules/raffle-win/profile/PhotoStep.tsx
docs/design/cream2-signin/INVENTORY.md
docs/handover/cream2-signin.md

## Six situations
- Signed out: sign-in comes first, then the same rules apply.
- No signal: ask read fails means today's landing; on the photo step, "Carry on".
- Reload or Back: no loop, no second ask in the same sign-in, old photo untouched.
- Second save: buttons locked while saving.
- Account type: same rule for dancer, teacher, DJ and organiser person; skips as the original brief item 7.
- Off or not loaded: switch off is exactly today; missing functions mean today's landing.
