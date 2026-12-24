# Raffle job 3: redraw three things (PRO plan)

Brief-version: 2
Size: 8 files, 300 lines
This is a DRAWING for the owner to approve, not a release. There is no "build this" yet.
Work on the existing branch `draw/raffle-job3-timeline` (head 60179ec04). Push only that branch. Do NOT open a PR, do not merge, do not push any `claude/*` branch.
Never run `gh api`. No database change, no migration, no edge function change, no new flag.
Read `docs/handover/raffle-job3-draw-timeline.md` on that branch first: it lists the harness, the cases and how to walk them.

## What main lacks
- A past date of a running event shows that date's winner -- grep: past-date-winner
- A raffle box for a date more than 60 days away -- grep: far-date

## The three changes (keep the approved Timeline look, nothing else changes)
1. No "Entries closed" anywhere. Nothing in the app closes entry. Remove the `closed` state and the cases `4-closed`, `8-closed`, `10-closed` from the screens, data and walk.
2. Past date of a running event: the event box and the festival box show THAT date's winner, never the next raffle. New cases `4-past-date-winner` and `10-past-date-winner`. If that date had no winner, the box is not shown: new case `4-past-date-nowinner`.
3. The box shows for its own raffle however far off the date is. New cases `4-far-date` and `10-far-date` (date 90 days away, written in full, with the year if it is next year).

Screen files stay presentational: data comes in as props. Made-up data lives in `prototype/raffle-job3/data.ts`.

## Files
- src/modules/event-page/bento/blocks/RaffleBlock.tsx
- src/modules/event-page/bento/modals/RaffleEntryDialog.tsx
- src/modules/event-page/sections/FestivalRaffleSection.tsx
- src/components/raffles/RaffleRedesignA.tsx
- prototype/raffle-job3/ (data.ts, dancerBox.tsx, main.tsx, shots)

## Six situations (draw only; nothing here saves real data)
- Signed out: the raffle box is public.
- No signal: unchanged from the current drawing.
- Reload or Back: the drawing reads made-up data only.
- Second save: nothing is saved by the drawing.
- Account type: not affected.
- Off or not loaded: raffle off or unread means no raffle box.

## Report
Walk every case at 390x844 and 320x640, commit the pictures under `prototype/raffle-job3/shots/`, update the report file. Say: cases drawn N of N, head sha, spill and page errors, any prop that needs new server data, files changed outside the list.
