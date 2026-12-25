# Raffle organiser screens: handover (dt_8e75d602c77e)

PR: #3627, branch `claude/raffle-organiser-screens`. Code commit 18aab115f. Not merged.

## Done
The approved drawing (39853deb1) moved into the listed files, plus the wiring below. `raffleTimelineFonts.ts` was not copied: none of these files import it.

## Values the drawing made up, now wired from `organiser_raffle_nights_v1`
- Dates set by hand: `night_override`. The "Turn off?" sheet names coming dates switched on by hand; the list marks any hand-set date.
- Party still running: `cutoff_at` in the future (the event's end unless a close time was set).
- Lock reason: `series_raffle_locked`, `role`, `can_edit`, and `locked` on a coming date that has not ended.
- Past-date ticket counts: already a real read (`fetchNightCount`). Nothing to wire.

## Also changed
- `raffle_locked` added to `FINAL_REFUSALS`.
- A failed series save now reads again, so a saved switch with a lost reply shows the truth.
- The "Turn off?" sheet closes if a new read shows a winner is locked.
- Remaining "night" lines in refusals and reasons now say "event"; four test files' strings changed to match.

## Left (owner or orchestrator)
- The PR body is still the TO FILL stub: this session may not run `gh api`, and `gh pr edit` is refused. Paste the text below.
- Follow-up: the brief asks for the running-party line on a `not_past` answer. `raffleApi.ts` was not in the file list and drops the status, so a date with a close time earlier than the party's end shows "That did not save. Try again."

## PR body

## Verified on real data
- Shapes surveyed: production read-only counts of series (raffle on/off, locked, lifecycle, over 100 dates) and dates (ended, cancelled, hand-set on/off, entries, wins); the live SQL of the nights read, series save and came save.
- Checks run: unit tests, tsc (app and root), knip, mojibake, dancer-area isolation, architecture lint, images, integrity.
- NOT verified: no signed-in session against the real server; CI results and the preview not read from this session.
## Phone QA
- Sizes checked: 390x844 and 320x640, 41 organiser cases from the drawing with a made-up server, no sideways spill and no page errors.
- Walked: switch, Turn off sheet, open and close sheets, list, past events, Did they come, refusals and errors.
- Not verified: real phone, signed-in preview, keyboard and screen reader.

## Test changes (why)
The drawing changed the screens on purpose: dates in full, "event" not "night", past events newest first under month headings. The assertions in `raffle.matrix`, `raffleSelling`, `pastSheets`, `eventDatesFixture`, `r4Raffle.matrix` and `sellEndedWords` were updated to the new words and order. None was removed or loosened.

## Checks on 18aab115f
- `npm run test:unit`: 42867 passed, 17 failed in 5 files this change does not touch (`eventViewCompat`, `latestEvents`, `occurrenceProgram`, `publicEventPageLineup` need the live database; `integrityCouldNotRun`). Not compared with a run on main.
- tsc run on 18aab115f: 0 errors in branch files.
- No `/code-review` round was run.
- `lint:architecture` (50 violations) and strict `check:images` fail the same way on `origin/main`; neither names a file this change touches beyond existing fixtures and tests.
