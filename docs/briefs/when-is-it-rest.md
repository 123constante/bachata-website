# "When is it?" website: create, home, public page, words (part 3)

Brief-version: 2

Repo `123constante/bachata-website`. Read first: `docs/handover/2026-12-27-when-is-it-website.md` and the main brief `docs/briefs/when-dates-website.md` (branch `brief/when-dates-website`). All its rules apply: the drawing is frozen and is the spec, move the drawn files, do not rewrite. Server contract `docs/briefs/when-dates-contract.md` is on admin `main` and live.

## What main lacks
- changes: create asks the three answers -- grep: sheetsNameDate
- changes: public page and organiser home say when there is no coming date -- grep: has_coming_date

## Files
- src/modules/organiser/p3/new/, p3/r4/ (R4HomeMatch, R4EventsMatch)
- src/modules/event-page/bento/ (DateBlock, EventStickyActionBar), share card and Google data
- src/modules/organiser/shared/selfServeErrors.ts, src/modules/organiser/events/schedule.ts

## Branch
FIRST: `git fetch origin claude/when-is-it-draw` and create your branch `claude/when-is-it-rest` FROM `origin/claude/when-is-it-draw`, not from main (it holds the drawing and whenModel.ts).

## Do
Handover "Left" steps 3, 4, 5 and 6, with tests for every `screens/create/cases.json` and `screens/public-home/cases.json` state.
Another worker is editing `p3/v2/` on `claude/when-is-it-draw`: do not edit any file in `p3/v2/`.

## Six situations (build and test each line that is not n/a; the reviewer ticks each)
- Signed out: sign in, come back to the same sheet with the choices kept.
- No signal: choices stay on screen and it says not saved.
- Reload or Back: leave warning while unsaved; after a save show server truth.
- Second save: nothing changed = nothing sent; a repeat press sends once.
- Account type: team member without manage rights reads only; dancer gets no editor.
- Off or not loaded: no half-drawn sheet; older screens still work if their flag is off.

## Rules
No new switch. Nothing spills sideways at 320 px; check at 390x844. Do not open a PR (not possible in your environment); the orchestrator does. Do not merge. Stop after the push and report. Push after each numbered step.
