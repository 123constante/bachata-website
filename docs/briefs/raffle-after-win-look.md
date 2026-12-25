# Brief: dancer "I can't come" and "Pick again" screens, the approved Timeline look
Brief-version: 2
Branch: claude/raffle-after-win-look
Lane: careful. Repo 123constante/bachata-website. Base origin/main. One PR. Model: sonnet.
Never merge, approve or apply to production. Stop after the push and report.
Size: 5 files, 150 lines
Design: owner-approved drawing 2026-12-24 at commit 39853deb1 on origin/draw/raffle-job3-timeline; pictures in prototype/raffle-job3/shots (cases 2 and 5); harness prototype/raffle-job3/dancerRaffles.tsx.

## Goal
Owner clicked "Build this". Move the drawing's after-win screens into main. Do not redraw or restyle.

## What main lacks
- a lost reply is reported as "did not save" -- grep: Keep my event

## Files
- src/modules/dancer-app/screens/home/RaffleCantCome.tsx
- src/modules/dancer-app/screens/home/raffleNightCards.tsx
- src/modules/dancer-app/screens/home/__tests__/raffleAfterWin.test.tsx
- src/modules/event-page/bento/modals/RaffleEntryDialog.tsx
- its test under src/modules/event-page/bento/modals/__tests__/

## What to build
1. Apply only the drawing's own change to the first three files: `git diff $(git merge-base origin/main 39853deb1) 39853deb1 -- <those files> | git apply --3way`. Do not check the files out: main has moved (the test file has a later race fix that must stay). Copy nothing else from the drawing branch.
2. Check that `raffleTimeline.css` on main defines the `rtl-d`, `rtl-cc` and `rtl-pa` rules these screens use, and that the screens' lettering matches the drawing (load the timeline fonts if the drawing gets them from somewhere main does not). Report what you found.
3. RaffleEntryDialog.tsx near line 306: `raffle_join_pool_v1` returns `pool_id: null` for `already_in`, which clears the remembered entry. Clear only when not `already_in` (`else if (!joined.already_in) clearRafflePoolEntry();`), with a test that fails without it.
4. If any other test or phone spec on main looks for the old words ("Choose another night", "Keep my night", "Pick your new night"), update it.

## Six situations
- Signed out: unchanged, the page requires sign-in.
- No signal: "We could not check if that saved. Try again.", button enabled.
- Reload or Back: state is re-read from the win.
- Second save: raffle_win_cant_come_v1 is safe to repeat.
- Account type: winner only, anyone else gets the "other" screen.
- Off or not loaded: unchanged loading and error states.

## Checks
Run the tests for these files, typecheck and lint. Fill the PR body's Verified and Phone QA lines with what you did and did not check.
