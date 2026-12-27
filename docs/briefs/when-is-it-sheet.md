# "When is it?" website: sheet and event page (part 2)

Brief-version: 2

Repo `123constante/bachata-website`. Read first: `docs/handover/2026-12-27-when-is-it-website.md` and the main brief `docs/briefs/when-dates-website.md` (branch `brief/when-dates-website`). All its rules apply: the drawing is frozen and is the spec, move the drawn files, do not rewrite. Server contract `docs/briefs/when-dates-contract.md` is on admin `main` and live.

## What main lacks
- changes: the "When is it?" sheet on the organiser event page -- grep: DatesSheet

## Files
- src/modules/organiser/p3/v2/ (new WhenIsItSheet, CancelReason, CancelNight, EditorV2, whenModel, useWhenDates)

## Do
Handover "Left" steps 1 and 2, with tests for every `screens/editor/cases.json` state and for `useWhenDates` (preview, shown, dates_changed, second batch failing). Keep the handover's decisions; team member: banner plus hidden date controls (Share and door stay).
Another worker is doing steps 3 to 6 (p3/new, p3/r4, event-page, words) on branch `claude/when-is-it-rest`: do not touch those files.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: sign in, come back to the same sheet with the choices kept.
- No signal: choices stay on screen and it says not saved.
- Reload or Back: leave warning while unsaved; after a save show server truth.
- Second save: nothing changed = nothing sent; a repeat press sends once.
- Account type: team member without manage rights reads only; dancer gets no editor.
- Off or not loaded: no half-drawn sheet; older screens still work if their flag is off.

## Rules
No new switch. Nothing spills sideways at 320 px; check at 390x844. Do not open a PR (not possible in your environment); the orchestrator does. Do not merge. Stop after the push and report. Push after each numbered step.
