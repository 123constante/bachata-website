# Handover: photo nudge, Website job 2 (PR #3572)

Branch `claude/photo-nudge`. Done: all three build points of BRIEF-photo-web2. Next: job 3 (stop-emails page, privacy words, four photo counts, P580).

## Facts for job 3
- Way back: `backPathFor` in `photoScreenDeps.ts`. A page that would send the dancer straight back is judged by `sendsUnfinishedBack` in `src/lib/accountRouting.ts`.
- `isDancerGatedTarget` counts My tickets and the teacher / DJ areas as locked, but no gate wraps them, so Back is allowed to go there.
- "Sign in again" signs out on this device first. Without that, `/auth` sends a browser holding a dead session straight back to the photo screen.
- `/account` can pass through `/finish-profile` first, so its photo address may be `?return=%2Faccount&back=%2Fapp%2Fhome`. Saved or Back, the dancer ends on Home (walked).
- tsc run on the final tree (`tsconfig.app.json`): 0 errors.

## Found, not fixed
- Job 1's padlocks: at 320 wide the bottom tabs are cramped; "Home" and "Nights" touch and one padlock is clipped. The page does not scroll sideways.
- Link words are unchanged: the festival tile and rating links still say "Finish your profile" / "Finish my profile" although they open the photo screen.
- The git hooks in `.githooks` are not executable in the cloud clone, so git skipped them. Checks were run by hand.

## PR body addition (gh is not allowed in this job: paste under job 1's text, one set of labels)

## Summary, job 2
- Photo screen: Back goes to `back`, else `return`; Home when that is unknown, unsafe or would bounce. Failed save and ended session say plain words; "Sign in again" keeps the way back, on the zoom step too.
- Doors, only when the photo alone is missing: /account, /finish-profile, the old account home, festival tiles, the event rating card, the Switch sheet's dancer link, the three /app rating links, and the ticket teaser's sheet (a caller of `appWelcomeHref`). The sign-in rule is unchanged. Decision 19 was already done in job 1.
- At 320 wide the four example pictures now fit.
- Tests changed because the link is meant to change: `goingState`, `profileCompletion.matrix`, `LevelRatingGate`, `FinishProfileToRating` (photo-only now links to the photo screen) and `photoExits` (an ended session has new words and a button). `whosGoingBox` got a type-only fix left from job 1.
- More than the 15 files in the brief: the extra ones are tests, the test harness, the allow-list and the teaser sheet.

## Verified on real data
- Shapes surveyed: production profiles, counts only. Live: 45 lack only the photo, 68 lack the photo and more, 71 lack something else, 128 finished. Archived: 68, of which 7 lack only the photo (the app treats them as no profile).
- Checks run: tests for the dancer app, src/lib, account, going, areas, event page and pages; typecheck; dancer-area isolation; mojibake.
- NOT verified: a real account; a real event address; the preview; CI results; the full unit suite.
## Phone QA
- Sizes checked: 390x844 and 320x844, no sideways scroll on the photo screen states
- Walked: local dev server, made-up backend. Locked tab, Back, reload, save, tab opens; /account, /account/dancer and /finish-profile; refused photo (real face check); failed save; ended session to sign-in; offline; dancer area closed
- Not verified: a real phone; the zoom step, festival tile, rating card and Switch sheet in a browser (tests only); signing in and returning to the photo screen
