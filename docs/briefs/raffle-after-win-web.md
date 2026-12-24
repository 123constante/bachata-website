# Brief: raffle job 2, website: pick again, "I can't come", "Did they come?"

Brief-version: 2
Repo: 123constante/Website
Branch: claude/raffle-after-win-web
Size: 15 files, 1500 lines
Design: docs/design/raffle-after-win/ (one spec table per drawn case)

## Goal
The winner's Home card offers "Choose another night" after a cancel or give-back and "I can't come" before the night. The organiser answers "Did <first name> come?" on a past night. Match the owner-approved mockup exactly.
Read first: docs/briefs/raffle-after-win-contract.md, docs/briefs/raffle-after-win-feature.md, docs/design/raffle-after-win/*.md (on branch brief/raffle-after-win-web).
Mockup source: branch proto/raffle-after-win, folder prototype/raffle-after-win (git fetch it). raffleNightCards.tsx, homeRaffleWin.tsx and PastSheets.tsx there show things only: MOVE those files into the app as drawn and add data around them. Do not rewrite them; small additions only. Never ship the prototype folder.

## What main lacks
- changes: no card for a reopened win -- grep: PickAgainCard
- changes: no give-back page -- grep: cant-come
- changes: past night sheet has no winner question -- grep: raffle_organiser_came_v1

## Files
- src/modules/dancer-app/screens/home/homeRaffleWin.tsx, raffleWinModel.ts, raffleNightCards.tsx (new), homeOptionB.tsx only if needed
- the /dashboard/cant-come page and its route (new)
- src/modules/raffle-win (pick again for a signed-in winner from pick_path, skipping "You won!")
- src/modules/organiser/p3/r4/PastSheets.tsx, pastSheets.css, the raffle API/model it reads
- tests next to each

## Build
Database functions per the contract; they are built by another job, so mock them in tests and degrade quietly if a field or function is missing (old card as today). The pick-again card reports itself to Home so there is one heading. View-only team member: question greyed, "View only: ask the owner." After a failed save: message shown, nothing changes, chosen answer or night stays chosen. No new switch. Nothing spills sideways at 320px.

## Tests
Each drawn case renders its words; can't-come calls with the win and night ids and shows the right screen per status; opening the page calls no write; double tap sends once; organiser answer can be changed; pick-again path skips "You won!".

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: the cant-come page asks to sign in and returns to the same win and night; Home shows no card
- No signal: standard error with retry; the win and the answer are unchanged
- Reload or Back: cant-come reloads to the current truth (already given back shows the pick card); nothing typed to lose
- Second save: buttons disable while saving; a repeat call is harmless
- Account type: another account sees "not yours" standard words; view-only organiser member cannot answer
- Off or not loaded: missing fields or functions leave today's screens
