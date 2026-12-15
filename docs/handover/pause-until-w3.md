# pause-until W3 handover

Done (all behind flags.pauseUntil; OFF = unchanged): PausedCard.tsx on the Every tab of a paused weekly series ("Paused, back <day>" from ws.backOn or the no-date line, Resume now, Change the date via W2's PauseUntilSheet with `change` words -> ONE series.set_back_on). EditorV2 reads ?pause=keep|pushback once (keep = card highlighted, no write; pushback = picker open), swaps it for tab=every, ignores unknown values and non-paused / one-off series. Every failure goes through mapPauseError/pauseFailure; notPaused refreshes the workspace. EndCard hides its duplicate "Make it live again" row when the card shows.
Left: GAP-1 "Paused since <date>" line; GAP-2 logged-out email link return path (see INVENTORY). Paused + all nights cancelled keeps the old EndCard path (no card).
Next: owner phone walk with the flag on; PR body is in docs/handover/pause-until-w3-PR-body.md.

## Fix round 1 (PR #3311 review)
Done: (1) ?pause= and the card share one condition (`pausedCardShows`): paused + all nights cancelled or draft drops the param, Night tab reachable. (2) Resume now is noUndo. (3) "This event is no longer paused." is a page-level line in EveryBody. (4) change mode words never say pause. (5) Push back offers only dates after ws.backOn. (6) card restyled to the mockup numbers (dark section, 10px gaps, 16px padding, 20.3px line) and moved to the top of the Every tab. (7) "Kept. Nothing changed." and the 2px border removed; no-date line is the mockup's tappable "Add a back-on date". Not built: screen J sign-in landing (own slice).

## Verified
- vitest src/modules/organiser/p3/v2: 116 files / 1524 tests pass; new tests: all-cancelled + ?pause=keep (pausedParam), Resume now noUndo + card first (pausedResume), push back later dates only, no-date control, change-mode words (pausedCard).
- tsc run on the branch head before commit: 0 errors. check:mojibake: see run below.
- The card CSS was compared to the mockup source numbers (colors, radii, padding, gaps, font sizes, line-height) by reading both, not by pixel diff.
## Not verified
- No 390x844 browser walk, no prod shape survey, no /code-review, no pre-ship, no CI run from here. The new tests were not run against the unfixed code.
- The spec JSON files (docs/briefs/pause-until-app/spec) were not available; the mockup source was used instead.
- Real refusal texts for set_back_on assumed from pauseError.ts.
