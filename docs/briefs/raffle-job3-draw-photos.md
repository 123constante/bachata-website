# Raffle job 3: redraw winner photos and the far-date line

Brief-version: 2
Size: 8 files, 200 lines
This is a DRAWING for the owner to approve, not a release. There is no "build this" yet.
Work on the existing branch `draw/raffle-job3-timeline` (head 3ddf55590). Push only that branch. Do NOT open a PR, do not merge, do not push any `claude/*` branch.
Never run `gh api`. No database change, no migration, no edge function change, no new flag.
Read `docs/handover/raffle-job3-draw-timeline.md` on that branch first: it lists the harness, the cases and how to walk them.

## What main lacks
- A raffle box that says when winners can pick a far-off date -- grep: far-date-line

## The two changes (keep the approved Timeline look, nothing else changes)
1. Winner photos come back. Every place the drawing lists winners on the event page box, the past-date box and the festival box shows a small round photo plus the first name, using `PersonAvatar` as main's `RaffleBlock.tsx` does. Keep the profile link where the drawing has one. A winner without a photo is not shown (today's board rule), so made-up data gives every shown winner a made-up photo (no real person, no outside image host).
2. A box for a date more than 60 days away (`4-far-date`, `10-far-date`) adds one line, in the box's small-text style: "Winners can pick this event once it is less than 60 days away." The line does not show for nearer dates.

Screen files stay presentational: data comes in as props. Made-up data lives in `prototype/raffle-job3/data.ts`.

## Files
- src/modules/event-page/bento/blocks/RaffleBlock.tsx
- src/modules/event-page/sections/FestivalRaffleSection.tsx
- src/components/raffles/RaffleRedesignA.tsx
- prototype/raffle-job3/ (data.ts, dancerBox.tsx, main.tsx, shots)

## Six situations (draw only; nothing here saves real data)
- Signed out: the raffle box is public.
- No signal: a photo that does not load shows the avatar fallback with the first name.
- Reload or Back: the drawing reads made-up data only.
- Second save: nothing is saved by the drawing.
- Account type: not affected.
- Off or not loaded: raffle off or unread means no raffle box.

## Report
Walk every case that shows a box at 390x844 and 320x640, commit the pictures under `prototype/raffle-job3/shots/`, update the report file. Say: cases drawn N of N, head sha, spill and page errors, any prop that needs new server data, files changed outside the list.
