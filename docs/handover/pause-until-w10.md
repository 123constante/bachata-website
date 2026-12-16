# Pause until a date, W10 handover (Push back picks, toast after Pause)

Brief: `brief/pause-until-w10:docs/briefs/BRIEF-pause-until-w10.md`. Branch `claude/pause-until-w10`. Inventory:
`docs/handover/pause-until-w10-INVENTORY.md` (27 rows, 7 GAPs, all closed).

## What changed (all behind the existing `flags.pauseUntil`)
- `eventStatusModel.ts`: `pausePicks(nights, today, from?)` counts 1 week / 2 weeks / 1 month from `from` (the current
  back-on date) when given and later than today; never lands on or before it; upper limit stays today+365.
  New `pausedToast(backOn)`: "Paused until 23 Dec" (same `dayMonth` as the sheet button) or "Paused".
- `EventStatusSheets.tsx`: `PauseUntilSheet` takes `pickFrom` (base date for the quick picks).
- `PausedCard.tsx`: passes `pickFrom={push ? ws.backOn : null}`. Change the date, Add a back-on date and push
  with no back-on date still count from today.
- `useEventStatus.tsx`: `pauseUntil` success now `done(P3_PATHS.events, { p3Toast: pausedToast(backOn) })`, and the
  editor's own toast is `quiet` (it unmounted with the page, which is why the walk saw none). The list reads it with
  `useCarriedWords` -> `RemovedBlock` when `organiserMatchEventPage` is on (exactly one), `RemovedToast` when off.
  Flags-off Pause (`pause()`) is untouched.

## Verified
- New `pauseUntilW10.test.tsx` (15 tests): far back-on gives three picks after it; capped at today+365; >335 days
  fewer picks / none, no crash; null back-on and change mode count from today; no nights -> existing empty words;
  dated pause lands on the real R4Events with ONE "Paused until 23 Dec"; Not sure yet -> "Paused"; refused pause
  stays and keeps the date; double tap sends once; switch off unchanged. 7 of them fail on the unfixed code.
- All `p3/v2/__tests__` + `r4/__tests__/matchEventStates.flag.test.tsx`: 121 files, 1615 tests pass.
- `npx tsc --noEmit -p .`: 0 errors. `npm run check:mojibake`: clean. `scripts/prepush-check.mjs`: not in repo.
- Prod shape survey (read-only, counts only): 4 paused series; recurring with back-on <=30d (30 coming nights,
  28 after back-on), back-on 31-335d (30 coming, 24 after), recurring with no back-on (52 coming), one one-off.

## Not verified
- Browser walk at 390x844 against a real organiser login (no organiser session in the cloud worker).
- Follow-up found by review, outside the brief's files: with `organiserMatchEventPage` on, the carried words show in
  `RemovedBlock` (r4/MatchStates.tsx), which has no timeout and is not cleared by the paused block's "Start it again";
  so "Paused until 23 Dec" stays on screen next to "Event is live again" until reload. Same pre-existing behaviour as
  "Removed from your events." Fix belongs in `useCarriedWords` (add a clear, call it from `markLive`).
- No PR opened from this worker (brief forbids `gh api`); open it from the branch.
