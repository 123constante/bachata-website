# Handover: finished pop-up fix 3
Done: ended chip now built from the workspace series the pop-up already loads (useEventWorkspace, same cache key as EventPage), added as an extra row only when Home does not list the series (endedSeriesSource in R4EventsMatch). Home-listed ended series keep today's path. Fixture offcal: Fridays is archived, absent from Home rows, workspace seeded in the query cache. New test "archived series that Home does not return"; it and 2 existing offcal tests fail on the unfixed code, pass now (15/15).
tsc run on HEAD (tsconfig.app.json): 25 output lines, 0 in FinishedPopup/R4EventsMatch/eventsFixture. check:mojibake clean.
Full src/modules/organiser/p3 vitest: only refusal.screenMatrix join:declined fails, and it fails identically without my change.

## Verified on real data
- Shapes surveyed: no new DB read; shape taken from the brief (prod: 666 archived series, none returned by organiser_home_v1).
- Checks run: vitest p3 tree, tsc, check:mojibake.
- NOT verified: other CI job steps (pre-ship, e2e), real prod data.
## Phone QA
- Sizes checked: none run.
- Walked: nothing.
- Not verified: 390x844 browser walk and shot-diff vs mockup; PR #3038 body not updated (gh api barred); no preview URL.
0 new fields, 0 new states, 0 GAP
