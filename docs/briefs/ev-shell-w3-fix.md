# Fix round: website#3083 (My events paused / finished / removed blocks, flag organiserMatchEventPage)

Size: 4 files, 130 lines

Work ON the existing branch `claude/ev-shell-w3` (PR #3083). Do not open a new PR. Under 130 lines changed.
Files (under `src/modules/organiser/p3/r4/`): `R4EventsMatch.tsx`, `MatchStates.tsx`, `__tests__/matchEventStates.flag.test.tsx`, `r4EventsMatch.css` only if needed.
Flag off must keep today's DOM and words. The original brief is `docs/briefs/ev-shell-w3.md` on branch `brief/ev-shell-w3`.

1. **Retry after a lost reply is stuck.** `useRestart` sends no `idempotencyKey`, so each tap makes a new key; after a commit whose reply was lost, the next tap is refused (`live -> live`) and the block stays. Keep ONE key per series until a success (`OwnerCommandVars.idempotencyKey`, `newIdempotencyKey()` as `shared/seriesCommands.ts` uses it). On ANY failure also reload the home read (invalidate `ORGANISER_HOME_KEY`), so an event that is already live drops the block.
   Trap: `Top` is a component defined inside the render body, so `PausedBlock` remounts on every parent render (a home reload) and loses the key and the error words. Hold the key and error where they survive that (in `R4EventsMatch`, per series id), or call `Top` as a plain function.
2. **Carried words lost in the plain drafts view and the error screen.** The words are read out of history, but the `plain` return (and the `organiserMatchStates` error screen) never render them, and `RemovedToast` is off with the flag on. With the flag on, show `RemovedBlock` in both: in the plain view straight under the "My events" title.
3. **"Make it live again" shows no success.** A finished series is in `m.past`, so after the tap nothing appears. The frozen drawing goes to the live-again state: that series is the selected one, with its name, `Live` pill, Share button, bold `Event is live again`, then "Edit every <weekday>" and dates once the home read lists them. This must hold BEFORE the home read refreshes (name row, pill, line; never another series' rows in between) and AFTER it, including when it comes back with only one coming date (a one-off, not in `series`).
4. **While the Finished block is shown** do not show another series' name row, Share, "Edit every" or dates under it. Tapping a different chip hides the Finished block and shows that series.

Tests (flag on; each must fail on the current head): second tap after a network error sends the same key, also after a home re-render in between; error words survive a re-render; removed words show in the plain drafts view and the error screen; finished tap success shows name, Live pill and the line, before and after the home data changes; Finished block shows with no other series' name row.

Run `npx tsc --noEmit -p tsconfig.app.json` (0 errors in your files) and the organiser tests; push to the same branch with `[worker-done <ticket>]` in the last commit subject.

Design: owner-approved frozen mockup `night-timeline.html` (states paused, live again, finished, removed); spec values are in `docs/briefs/ev-shell-w3.md`.
