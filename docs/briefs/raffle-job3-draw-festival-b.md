# Raffle job 3: redraw the festival box (B), "Turn off?" and full dates

Brief-version: 2
Size: 10 files, 400 lines
This is a DRAWING for the owner to approve, not a release. There is no "build this" yet.
Continue on branch `draw/raffle-job3-timeline` (it exists; check it out, do not recreate it). Push only that branch. Do NOT open a PR, do not merge, do not push any `claude/*` branch.
Never run `gh api`. No database change, no migration, no edge function change, no new flag.

Owner, verbatim: "create 3 mockups with the design we already have on the festival page" then picked "B: a reel per pass". And on short dates: "Write them in full".

## What main lacks
- A reel per free pass on the festival box -- grep: One of these could be yours
- The "Turn off?" question -- grep: Keep it on

## Read first
- `docs/design/raffle-job3-festival-b.md` on branch `brief/draw/raffle-job3-timeline`: option B (HTML inside). Match its layout, sizes, colours and words exactly.
- `docs/handover/raffle-job3-draw-timeline.md` on the draw branch: the harness and the cases.

## Change 1: festival box = option B
- Change the real `FestivalRaffleSection` (presentational: data in as props or from the file that already fetches it). Keep the dark Lucky Reels look.
- One reel per free pass; a won pass shows the initial and first name (never a surname). 1 to 10 passes: at most 4 reels per row, wrapping; nothing spills at 320.
- States to draw as cases: open (none won), some won, you are in, all won, 1 pass, 10 passes, very long first name, entries closed with no winner yet, raffle off or not read (no box at all).
- "Enter" stays while a pass is left. Words say "festival" or "event", never "night".
- TRACE the data and report it, do not guess: which live call gives passes total, passes left, winners' first names, dancers in the draw and on/off for a festival (look at `raffle_public_board_v1` and `get_event_raffle`, migrations are in the admin repo, which you may not have: say so). List every value the app cannot get today.

## Change 2: "Turn off?" asks whenever a coming event has the raffle on
- `RaffleParts.tsx`, the `waiting` condition: today it needs entries above zero or a winner. Entries is attendance plus wins, so it usually does not ask. It must ask whenever any coming, not cancelled event has the raffle on. No coming event with it on = off at once. Update the matching walk cases.

## Change 3: dates and day names written in full on every raffle screen
- "Friday 15 January", never "Fri 15 Jan" or "Sat 6 to Sun 7 Mar". Fix the sliced day and month names in `R4RaffleV2.tsx`, `PastSheets.tsx`, the Turn off list, the open/close sheet, the festival header in the drawing. Check 320 wide.

## Files
- src/modules/event-page/sections/FestivalRaffleSection.tsx
- src/components/raffles/raffleTimeline.css
- src/modules/organiser/p3/events/raffle/RaffleParts.tsx
- src/modules/organiser/p3/events/raffle/RaffleSheet.tsx
- src/modules/organiser/p3/r4/R4RaffleV2.tsx
- src/modules/organiser/p3/r4/PastSheets.tsx
- prototype/raffle-job3/

## Six situations (draw and report each line; nothing here saves real data)
- Signed out: the festival box and entry need no sign-in; organiser screens keep their sign-in gate.
- No signal: a failed switch save shows the message and keeps the old value.
- Reload or Back: the drawing reads made-up data only.
- Second save: nothing is saved by the drawing; "Turn off?" is asked again only while the switch is still on.
- Account type: only owner or admin change the switch.
- Off or not loaded: raffle off or unread means no raffle box.

## Report
Run `walk.mjs` for all cases at 390x844 and 320x640 and commit the new pictures. Report: each case drawn or not (N of N), head sha, spill and error results, the data trace, and files changed outside the list.
