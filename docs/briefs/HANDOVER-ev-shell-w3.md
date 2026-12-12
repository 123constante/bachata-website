# Handover: ev-shell-w3 (My events: paused, live again, finished, removed)

Brief: docs/briefs/ev-shell-w3.md (sha 1b66ea0). Branch claude/ev-shell-w3 from main 3af335d (website#3080 is in). All behind `organiserMatchEventPage`; flag off renders today's DOM.

## Done
- `r4/MatchStates.tsx` (new): `useCarriedWords` (reads `p3Finished` / `p3Toast` once into state, drops them from history), `PausedBlock`, `LiveAgainLine`, `FinishedBlock`, `RemovedBlock`.
- `R4EventsMatch.tsx`: Paused pill and block in place of Share; Live pill and "Event is live again" after a restart; Finished block; Removed block instead of the floating toast (flag on); "Edit every" href ends `?tab=every`.
- `r4EventsMatch.css`: new rules, all under `.r4me`, px only.
- Tests: `__tests__/matchEventStates.flag.test.tsx` (9 tests: flag off, paused series, paused one-off, paused no next date, failed restart, non-owner x2, finished with and without router state, removed).

## Decisions
- Restart command: `lifecycleCommand('live')` (series.set_lifecycle to live), the same one the event page sends from EndCard `onLive` (EveryBody/OneOffBody `setLife('live')`). Sent through `useOwnerCommand`, which refreshes the home read. `series.resume_run` is only the Undo of an End, so not used here.
- Version: Home carries no series version, so `expected_version` is omitted (envelope allows it). If the server insists on one, the refusal words show and the block stays.
- Only page role owner or manager gets "Start it again" / "Make it live again".
- Removed block shows whatever `p3Toast` carried; it is on the main face only, not the plain drafts list.
- Nothing sets `p3Finished` yet (the event page does that, outside this brief's files).

## Left / not verified
- No 390x844 browser walk and no prod-shape survey (cloud worker, no flag-on preview login, read-only Supabase not queried).
- A paused one-off that is one of several one-offs (no series chip) has no screen head, so no block; only a single party or a chosen series is a head.
- Pixel values are copied from the brief, not measured.

tsc: `npx tsc --noEmit -p tsconfig.app.json`: 0 errors in r4/ files (other errors are missing generated `+types`, pre-existing).

PR: not opened (this worker may use plain git only; gh pr and gh api are refused). Needs owner: open the PR from claude/ev-shell-w3 with the Verified on real data and Phone QA blocks (NOT verified: browser walk, prod shape survey, CI jobs not run locally beyond vitest r4, tsc, check:mojibake).

## Fix round (dt_d73b982972df)
- Restart key kept per series in R4EventsMatch (useRestartStore) until success; any failure invalidates ORGANISER_HOME_KEY; error words survive Top remount.
- RemovedBlock shown in plain drafts view and error screen.
- Finished tap now draws the revived series (name, Live pill, line) before and after the home read, incl. one coming date.
- Finished block stands alone; another chip hides it.
- tsc run on 5a9e027: 0 errors in branch files. p3 vitest: 338 files pass. check:mojibake ok.
- Not verified: 390x844 browser walk, prod data shape survey, CI jobs.
