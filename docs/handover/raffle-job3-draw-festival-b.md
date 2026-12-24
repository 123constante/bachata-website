# Raffle job 3: festival box B, "Turn off?" and full dates (report)

Brief: `docs/briefs/raffle-job3-draw-festival-b.md` on `brief/draw/raffle-job3-timeline` (blob 44f40dc, Brief-version 2). Ticket dt_05fadaafb60c.
Branch: `draw/raffle-job3-timeline`, continued from 3f5fa9b. This is a DRAWING for the owner to approve, not a release. No PR was opened: the brief says not to.
No database change, no migration, no edge function change, no new flag. Production was read only (function definitions and counts).
The earlier report for this branch is `docs/handover/raffle-job3-draw-timeline.md`; how to build and walk the drawing is unchanged.

## What changed

1. **Festival box = option B.** `FestivalRaffleSection.tsx` now has `FestivalRaffleBox` (presentational, every fact a prop) and `FestivalRaffleSection` (reads the facts, opens the entry screen). Dark Lucky Reels box, one reel per free pass, at most 4 reels a row, a won pass shows the initial and the first name only.
2. **"Turn off?"** asks whenever a coming, not cancelled event has the raffle on (`RaffleParts.tsx`, `waiting`). No coming event with it on = off at once.
3. **Dates in full** on the raffle screens: "Friday 15 January", rows "Friday 15" under a month heading.

## Cases: 92 of 92 drawn

Walked at 390x844 and 320x640 on the final code: sideways spill 0, page errors 0, short day or month names 0 (`CASES 92 BAD 0`, `prototype/raffle-job3/shots/walk-results.txt`). The walk now also fails a case that shows a short day or month name.

Festival box cases (`?case=`), each drawn at both sizes:

| State in the brief | Case | Drawn |
|---|---|---|
| open, none won | `10-enter` (also `4-fest`) | yes |
| some won | `10-some` | yes |
| you are in | `10-in` | yes |
| all won | `10-winner` | yes |
| 1 pass | `10-one`, `10-onewon` | yes |
| 10 passes | `10-ten` (4 won), `10-tenwon` | yes |
| very long first name | `10-long` | yes |
| entries closed, no winner yet | `10-closed` | yes, from made-up facts only (see the trace) |
| raffle off (no box) | `10-off` | yes |
| raffle not read (no box) | `10-unread` | yes |
| extra: a winner the page cannot name | `10-noname` | yes |

Turn off cases changed: `2-nothing` now asks (nobody entered, but a coming event has the raffle on); new `2-nocoming` (no coming event with it on: off at once); `2-saving` now taps "Turn off" in the question first. The other 79 cases are as before, with dates in full.

## Data trace (read from production, read only, 2026-12-24)

The admin repo with the migrations is not in this sandbox. The live function definitions were read instead with `pg_get_functiondef` on project `stsdtacfauprzrdebmzg`.

| Fact on the box | Live call | Field |
|---|---|---|
| Raffle on or off for this festival | `raffle_event_is_on_v1(p_event_id, p_occurrence_id)` | boolean: the date's own switch, else the series switch |
| Passes in total | `raffle_public_board_v1()` | `nights[].winners_count` (from `raffle_nights.winners_count`, 1 to 10 by a table check, 1 when no row) |
| Passes left | `raffle_public_board_v1()` | `nights[].seats_left` (total minus locked and attended wins) |
| Winners' first names | `raffle_public_board_v1()` | `nights[].winners[].first_name` (first word only; never a surname) |
| Dancers in the draw | `raffle_public_board_v1()` | `pool_count` |
| You are in | none | remembered on the phone (`raffleSession`), not asked from the server |

`get_event_raffle` is the OLD raffle (`event_raffle_entries`, one winner, switched by `has_raffle`). It has no pass count, no passes left and at most one winner name. The festival box no longer calls it; Enter now joins the one shared draw, the same as the event page box.

Values the app cannot get today:

- **Entries closed with no winner yet.** The board sends no closing time and no "closed" flag. When a date's entries end with no win, the date just leaves `nights[]`. So `10-closed` is drawn from a prop only (`closed`), and the live box shows nothing in that state.
- **A festival more than 60 days away.** The board lists dates from yesterday to 60 days ahead. Further out there is no pass count, so the live box shows nothing, even with the raffle on. Of 6 live festivals with a coming date today, 3 are more than 60 days away.
- **The name of every winner.** The board names a winner only with a real first name AND a photo. A pass can be won by someone it does not name: `seats_left` drops but no name comes. Drawn as a tick and "Won", line "2 of 3 passes won" (`10-noname`).
- **Which pass a winner won.** Winners come oldest first; reels fill left to right.
- **You are in, from the server.** Phone memory only; a new phone shows Enter again (entering twice is refused by the server, as today).
- **When entries close**, so the box cannot say it.

Shapes seen in production (counts only): 17 festival series, each with exactly 1 date; 0 live festivals have the new raffle switch on today; 2 live festivals still have the old `has_raffle` on, and those will show no box with this drawing because the new switch is off.

## One thing to decide before this ships

The festival box now needs `VITE_ENABLE_RAFFLE_V2` on (the board is a raffle v2 read, and a guard test forbids calling it with the flag off). With that flag off the festival page shows NO raffle box, where today it shows the old one. Whether the flag is on in production could not be checked from here.

## Six situations

- Signed out: the festival box and entry need no sign-in (no auth read in the box). Organiser screens keep `WorkspaceGate`, untouched.
- No signal: a failed switch save shows the message and keeps the old value: `3-failed`.
- Reload or Back: the drawing reads made-up data only.
- Second save: nothing is saved by the drawing; "Turn off?" is asked again only while the switch is still on (`2-ask`, then `2-off`).
- Account type: only owner or admin change the switch (`1-viewonly`, `3-owner`).
- Off or not loaded: no raffle box (`10-off`, `10-unread`, `4-nobox`).

## Files changed outside the brief's list

- `src/modules/organiser/p3/r4/raffleTimeline.css`: the date column is wider for full day names; an Off row puts its words under the full date.
- `src/modules/event-page/utils/raffleCountdown.ts`: removed `formatDrawDate`. The festival box was its only user, and it printed a short month.
- `src/modules/event-page/sections/__tests__/FestivalRaffleBox.test.tsx` (new): every box state as a table.
- Tests changed on purpose, nothing deleted, skipped or loosened:
  - `removedExtraDatePage.test.tsx`: the festival band now reads the raffle board, so the test gives it one and turns `raffleV2` on. Same four switch rows, same expectations.
  - `raffleSelling.test.tsx` and `pastSheets.test.tsx`: titles and rows pinned short dates ("Raffle, Fri 18 Dec", "Fri 4 Dec", "Fri 20"). They now pin the full words, per the owner's "Write them in full".
  - `useRaffleBoard.test.ts`: the festival box joins the list of files allowed to read the raffle board. It reads it only with `flags.raffleV2` on, as that test demands.
  - `eventDatesFixture.test.tsx`: the past date page title was pinned as "Fri 4 Dec"; now "Friday 4 December". This is the same page the raffle's past events open, so the organiser's events screen shows the full date there too.
  - `consistency.matrix.test.tsx`: the short-date exception the last round added for `R4RaffleV2.tsx` is removed. The file is back to exactly what `main` has.
- `prototype/raffle-job3/walk.mjs`: lists short day or month names per case.

## Checks

- `npm run test:unit` on the final code: 42852 passed, 19 failed on the first full run. 2 were this round's and are fixed (`useRaffleBoard.test.ts` flag guard, `eventDatesFixture.test.tsx` short date); those files then pass. The other 17 are the same ones the earlier report lists as failing on a clean `main` in this sandbox (live-database contract tests with the network blocked, and `integrityCouldNotRun`). The full suite was not run a second time after the 2 fixes; the 5 touched test files were (63 of 63 pass).
- tsc run on the final commit: 0 errors in branch files.
- `npm run typecheck` (`tsc -p tsconfig.app.json --noEmit`): 0 errors. `npx tsc --noEmit -p .` checks no files in this repo, as the earlier report says.
- `node scripts/check-knip.mjs`: pass (557 findings, baseline 557).
- `npm run check:mojibake`: pass.
- `npm run check:dancer-area-isolation`: RED, as it already was on this branch before this round (rule (a): the branch changes dancer-app files and others together). Not red on main. Nothing in this round touches dancer-app.
- `scripts/prepush-check.mjs` does not exist here. By hand: no PR body, no migration, no undo SQL, no new guard entry-point script.

## Verified / Not verified

Verified: all 92 cases walked in a real browser at 390x844 and 320x640 with made-up data; the festival, Turn off, raffle list and past event pictures were looked at; the data trace was read from the live function definitions.

Not verified:

- No unit test covers the new "Turn off?" rule; it is shown by the walk cases `2-ask`, `2-nothing`, `2-nocoming` only.
- The live festival page with a real festival: none has the raffle on, so the box was only seen with made-up data.
- `/code-review` and `npm run pre-ship` were not run. No e2e suite was run. The Vercel preview was not opened (the drawing is its own build; the pictures are in `shots/`).
- The branch is 1 commit behind `main`; it was not merged or rebased.
- Dancer screens outside the brief's list were not edited; the walk found no short date on any drawn case.

## Next steps

1. Owner looks at `prototype/raffle-job3/shots/390-10-*.jpg` and `320-10-*.jpg`, then the Turn off and date pictures.
2. If approved and the two missing states matter (closed with no winner; more than 60 days away), the public board needs a small change in the admin repo to send them.
