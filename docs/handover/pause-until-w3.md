# pause-until W3 handover

Done (all behind flags.pauseUntil; OFF = unchanged): PausedCard.tsx on the Every tab of a paused weekly series ("Paused, back <day>" from ws.backOn or the no-date line, Resume now, Change the date via W2's PauseUntilSheet with `change` words -> ONE series.set_back_on). EditorV2 reads ?pause=keep|pushback once (keep = card highlighted, no write; pushback = picker open), swaps it for tab=every, ignores unknown values and non-paused / one-off series. Every failure goes through mapPauseError/pauseFailure; notPaused refreshes the workspace. EndCard hides its duplicate "Make it live again" row when the card shows.
Left: GAP-1 "Paused since <date>" line; GAP-2 logged-out email link return path (see INVENTORY). Paused + all nights cancelled keeps the old EndCard path (no card).
Next: owner phone walk with the flag on; PR body is in docs/handover/pause-until-w3-PR-body.md.

## Verified
- vitest src/modules/organiser/p3: 410 files / 12912 tests pass (2 new files, 16 tests: pausedCard, pausedParam).
- tsc run on the branch head: 0 errors in branch files. check:mojibake clean.
## Not verified
- No PR was opened and no preview URL exists: this worker may not run `gh pr` or `gh api`. Open the PR from the pushed branch.
- No prod shape survey, no 390x844 browser walk, no /code-review, no pre-ship, no CI.
- Card is styled light (organiser rule) with the spec's numbers; not compared to the dark mockup.
- Real refusal texts for set_back_on assumed from pauseError.ts.
