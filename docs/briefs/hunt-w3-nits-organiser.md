# Brief: fix(organiser): review follow-ups on create, night and team screens
Brief-version: 2
Branch: claude/hunt-w3-nits-organiser
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 15 files, 500 lines
Design: existing screens. No new look, no new control; only words and states that already exist elsewhere in the app.

## Goal
Close the review follow-ups below, so no screen says something wrong, hangs, or drops what was typed.

## What main lacks
- These follow-ups were noted in reviews and not fixed -- grep: the file and name given on each line

## Database (already live on prod; do not write SQL)
- No database change. A fix that needs one is listed in the PR body, not built.

## Files
src/modules/organiser/team/AddSomeoneR2.tsx
src/modules/organiser/p3/ (NightBody, eventActions, NewNightPage, CreateFlow, CreateStepsV2, useCreateSave, useSeriesTypes, kindKeep.test)
src/modules/event-page/bento/BentoPage.tsx (test wiring only)
person page save hook
tests beside them

## What to build
Line numbers are from older heads. Check each item in current main first; if already fixed, say so and skip it. If a fix needs a new control, a changed layout, or a money or stored-data choice, do not build it: list it in the PR body.
1. src/modules/organiser/team/AddSomeoneR2.tsx (~117): a refused clipboard loses the shown link on the next tap. Clear the message only on success.
2. Person page saves do not refresh ORGANISER_HOME_KEY (team saves already do).
3. p3 v2 NightBody: the no-door switch is tappable while the date is unread; a chip tapped while loading, and the Venue and Video chips, give no feedback. Add a test for the Tickets chip loading lock (~499). A refusal after a night switch mid-save must name the night.
4. eventActions.ts nightUrl(null): a paused series link keeps the old ?occurrenceId= when shared. Also test the paused share wiring in BentoPage.tsx (~245).
5. NewNightPage.tsx has no Back guard; FormStep in CreateFlow.tsx (~262) drops typed input on Back.
6. CreateStepsV2.tsx: phone Back with the sessions sheet open loses typed rows; guard is off in the "partial" state so repeated Back forgets unsent parts; Back does nothing while a stalled save has no timeout.
7. kindKeep.test.tsx (~460): also assert step=1 and guards()===1.
8. useCreateSave.ts (~427): dateStays is used without pastEnd, so a cancelled or edited date past the repeat end may return. Compare its Monday weeks with the server's 7-day blocks for "every 2 weeks" on several weekdays and fix the client if they differ.
9. From #3735: a night-price read answering ok:false still shows Publish and Done; useSeriesTypes stays "Loading" when the sales summary is paused offline. Use the existing failure state with retry.

## Tests (each red on unfixed code first)
- One test for each behaviour fixed. Wording-only changes need the existing tests updated, no new file.

## Rules
- Never run `gh api`. Read files with git.
- Run your own tests, typecheck and the CI checks that fail most before the last push.
- Put a "Verified on real data" block with an honest "Not verified" in the PR body, from the repo PR template.
- Use HTML entities for punctuation in JSX.

## Six situations
- Signed out: same access rules as today on every screen touched.
- No signal: typed input stays; a read that times out shows the existing failure state.
- Reload or Back: Back guards must not lose typed input.
- Second save: a double tap or repeat sends one command.
- Account type: unchanged for every account type.
- Off or not loaded: a control whose data is not loaded is disabled or shows the existing loading state.
