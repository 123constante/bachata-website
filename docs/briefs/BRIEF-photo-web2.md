# BRIEF: photo nudge, Website job 2 of 3: the photo screen and the other doors

Branch: `claude/photo-nudge` (exists; job 1 is on it). Work on it and push to it. PR website#3572.
Model: opus. Never merge or approve. Stop after the push and report.
Size: 15 files, 1500 lines
Design: prototype/photo-nudge/spec/ cases 30 to 35, 37 to 48, 50 and 51 (json per case: exact CSS, sizes and text at 390x844; build from these, match every visible detail; nothing may spill sideways at 320 wide)
Brief-version: 2

## What main lacks
- changes: the photo screen's second link for Back -- grep: returnPathFor
- changes: the Sign in again button on the photo screen -- grep: Sign in again

## Read first
- `docs/briefs/FEATURE-photo-nudge.md` on branch `brief/photo-web`: journey J6, the Photo screen grid row, decisions 1 to 4, 8 to 10, 19, the failure list lines "Photo", "Doors".
- `docs/handover/2026-12-23-photo-nudge-web1.md`: the exact addresses job 1's buttons send, including `back`.
- `prototype/photo-nudge/INVENTORY.md` part 4, part 6 and `prototype/photo-nudge/PhotoScreen.tsx` (today's screen plus the door changes). Merge `origin/main` first, then port the edits into the real file; do not overwrite newer code. Never import from `prototype/`.

## Build (no switch; undo = revert)
1. Photo screen: Back goes to `back` when present, checked the same way as `return`; else to `return`; Home when unknown or when that page would send them straight back (`isDancerGatedTarget`). Never a locked tab, never a loop.
2. Photo screen: the save-failed words (decision 8), "Sign in again" with the way back kept (decision 9, the zoom step too), every case in spec 37 to 46.
3. Doors (J6), only when the photo ALONE is missing, through the one shared rule `photoOnly` in `src/lib/authRouting.ts`, no copy per door: site Profile link (/account), /finish-profile link (names no page = Home), old account home, festival "I'm going" tiles, the rating card on an event page, the Switch sheet's dancer link (its own link only; do not change the shared sign-in rule, decision 3), the three rating links in /app. Check Home's "Finish", "Finish profile" and "Share my page" line (decision 19): job 1 may have done them; finish what is missing. Grep the callers of `appWelcomeHref` and `oldDancerHomeRedirect`; one test lists every door in J1 to J6 and fails when one still opens the questions for a dancer missing only the photo.

## Not in this job (job 3)
The stop-emails page, the privacy words, the four photo counts and P580 (the "Photo uploaded!" messages). Report only, do not fix, anything you find wrong in job 1's card.

## Rules
- Six situations for every screen touched and the matching failure-list lines: a test each.
- Do not edit `src/pages/AuthCallback.tsx` or `auth-otp-routing.ts` (another job owns them).
- A file outside `scripts/dancer-area-isolation-allowlist.json` that you must touch: add it there with one line why.
- Run only your own tests plus typecheck (`tsconfig.app.json`; `tsc -p .` checks nothing).
- Do not use `gh`; write the PR body addition into `docs/handover/2026-12-23-photo-nudge-web2.md`.

## Files
src/modules/dancer-app/screens/photo/PhotoScreen.tsx
src/modules/dancer-app/screens/photo/photoScreenDeps.ts
src/modules/dancer-app/screens/photo/photoFlow.ts
src/modules/dancer-app/screens/photo/posterPhoto.css
src/modules/dancer-app/screens/onboarding/steps.tsx
src/lib/authRouting.ts
src/lib/accountRouting.ts
src/modules/dancer-app/gate/
scripts/dancer-area-isolation-allowlist.json
the files holding the J6 doors, found by grep
tests for the above

## Six situations
- Signed out: the photo screen asks for sign-in as today and keeps `return` and `back`; doors behave as today.
- No signal: pick, upload or save offline shows plain words and a way to try again; the picked photo is kept.
- Reload or Back: Back goes as in build point 1; a reload keeps the way back.
- Second save: a double tap saves once; a finished-in-another-tab photo shows today's change-photo screen.
- Account type: only a dancer missing just the photo gets the new doors; organiser-only, archived, view-only, no profile and more-missing see today's pages.
- Off or not loaded: while "only the photo" is loading no door flashes question 1 (the two old-site doors draw today's page first, as today); dancer area closed goes to /account.
