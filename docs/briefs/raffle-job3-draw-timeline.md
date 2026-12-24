# Raffle job 3: DRAW the Timeline look on the real app screens

Brief-version: 2
Size: 15 files, 1500 lines
This is a DRAWING for the owner to approve, not a release. There is no "build this" yet.
Work on branch `draw/raffle-job3-timeline` (create it from main). Push only that branch, in slices. Do NOT open a PR, do not merge, do not push any `claude/*` branch.
Never run `gh api`. No database change, no migration, no edge function change, no new flag.

Owner, verbatim: "I need all of these screens rebuilt and upgraded with Fable. The only similar thing should be the colors, which is cream, I believe, for the dancers, and then for organizers I think it is white."

## What main lacks
- The Timeline look on the raffle screens -- grep: prototype/raffle-job3
- The "Turn off?" question -- grep: Keep it on
- The unknown can't-come message -- grep: could not check if that saved
- The running party message -- grep: when the party has finished

## Read first
- `docs/design/raffle-job3-timeline.md` on branch `brief/draw/raffle-job3-timeline`: the look the owner approved (HTML inside). Match its layout, sizes, colours and words.
- `docs/design/raffle-job3-inventory.md` (every word, its source) and `raffle-job3-checks.json` (every state and tap), same branch.
- Branch `draw/raffle-job3` (old drawing, refused look): reuse only its harness in `prototype/raffle-job3/` and how it mounts real components. Do not reuse its look.

## How to draw
- Change the real screen components so they look like Timeline. Keep screen files presentational: data comes in as props or from the file that already fetches it. These exact files move into the app later.
- `prototype/raffle-job3/` holds `data.ts` (made-up data only), `main.tsx`, `index.html`, `vite.config.mjs`, `build.mjs`, `walk.mjs`.
- Every case is shown with the real site header and footer around it, chosen by `?case=<name>`, inside one index page that links them in journey order.
- Draw every state in the checks file.
- Owner decisions that override the look file: an event with no raffle shows NOTHING raffle-related (no "Win a free night elsewhere" box); screens say "event", not "night" (fixed phrases like "Pick a night" stay); admin also asks "Turn off?" on a white screen (admin lives in another repo, so draw it as a prototype-only stand-in).
- Also draw the organiser open/close sheet (`RaffleSheet.tsx`, used by R4Raffle and v2/NightHub) in the same look.
- Win, pick and share pages are out of scope.
- `walk.mjs` opens every case at 390x844 and 320x640, reports sideways spill and page errors, and saves a screenshot per case. Commit the pictures under `prototype/raffle-job3/shots/`.
- If a state cannot be drawn on the real component without a new data call, draw it with a prop and list it in the report.

## Files
- src/modules/organiser/p3/r4/R4Raffle.tsx
- src/modules/organiser/p3/r4/R4RaffleV2.tsx
- src/modules/organiser/p3/r4/PastSheets.tsx
- src/modules/organiser/p3/events/raffle/RaffleParts.tsx
- src/modules/organiser/p3/events/raffle/RaffleSheet.tsx
- src/modules/organiser/p3/events/raffle/raffleModel.ts
- src/modules/event-page/bento/blocks/RaffleBlock.tsx
- src/modules/event-page/bento/modals/RaffleEntryDialog.tsx
- src/modules/event-page/sections/FestivalRaffleSection.tsx
- src/components/raffles/RaffleRedesignA.tsx
- src/components/raffles/RaffleNightCarousel.tsx
- src/components/raffles/RaffleWinnersWall.tsx
- src/modules/dancer-app/screens/home/RaffleCantCome.tsx
- src/modules/dancer-app/screens/home/raffleNightCards.tsx
- prototype/raffle-job3/ (new)

## Six situations (draw and report each line; nothing here saves real data)
- Signed out: organiser screens keep the existing sign-in gate; the public raffle box and entry need no sign-in.
- No signal: a failed save keeps what was typed and shows the message.
- Reload or Back: the drawing reads made-up data only; Back from a past date returns to the list.
- Second save: nothing is saved by the drawing; the switch question is asked again only if the switch is still on.
- Account type: only owner or admin change the switch; team sees it greyed with the reason; others get the existing refusal.
- Off or not loaded: raffle off or unread means no raffle box.

## Report
Each case drawn or not drawn (N of N), head sha, spill and error results, props that need new server data, and files changed outside the list.
