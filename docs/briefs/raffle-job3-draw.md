# Raffle job 3: DRAW the switch warning, organiser night list and three messages on the real screens

Brief-version: 2
Size: 8 files, 500 lines
This is a DRAWING for the owner to approve, not a release. There is no "build this" yet.
Work on branch `draw/raffle-job3` (create it from main). Push only that branch. Do NOT open a PR, do not merge, do not push any `claude/*` branch.
Never run `gh api`. No database change, no migration, no edge function change, no new flag.

## What main lacks
- A drawing of the organiser list of raffle nights -- grep: prototype/raffle-job3
- The unreachable-number message -- grep: not in the draw. Try another number
- The unknown can't-come message -- grep: could not check if that saved
- The running party message -- grep: when the party has finished

## How to draw (same method as branch `draw/teachers-list`, read `prototype/teachers-list/` there first)
- Edit the real screen components so they show the new states, keeping screen files presentational (data comes in as props or from one small data module).
- `prototype/raffle-job3/` holds `data.ts` (made-up data only, no real names or phone numbers), `main.tsx`, `index.html`, `vite.config.mjs`, `build.mjs`, `walk.mjs`.
- Each screen is shown with the real site header and footer around it, chosen by `?case=<name>`.
- `walk.mjs` opens every case at 390x844 and 320x640, reports sideways spill and page errors, and saves a screenshot per case. Run it if a browser is available and commit the pictures under `prototype/raffle-job3/shots/`; if not, say so in your report.

## Cases to draw
1. Organiser Raffle page, list of nights: coming nights with the raffle on come first; 8 shown, then "Show more". Each night shows its date and every winner's name. No entrant count. Past nights stay in Past events. Cases: none, one, many, one cancelled night.
2. Organiser series switch, turning OFF when people would lose out: a "Turn off?" question first. Cases: people waiting (ask); cannot turn off because a coming winner is already locked (say why); cannot turn off because of an admin lock (say why); some nights were set by hand and stay on (say which); save failed; nothing to lose (no question).
3. Public raffle entry, on the next visit on the same phone, when WhatsApp later reported it could not reach the number: show "We could not send a WhatsApp to that number, so it is not in the draw. Try another number." with the number box ready. Draw it in BOTH `RaffleEntryDialog` and the `/raffles` page (`RaffleRedesignA.tsx`), from one shared piece.
4. "I can't come" when we do not know if it saved: "We could not check if that saved. Try again."
5. Past night "Did <name> come?" while the party is still running: "You can answer when the party has finished." Past night with a no-show says who won, never "Nothing to do".

Use the words above exactly. Loading and other error states use the app's one standard design; do not draw them.
If a case cannot be drawn on the real component without a rewrite, stop on that case, say why, and draw the others.

## Files
- src/modules/organiser/p3/r4/R4Raffle.tsx
- src/modules/organiser/p3/r4/R4RaffleV2.tsx
- src/modules/organiser/p3/r4/PastSheets.tsx
- src/modules/organiser/p3/events/raffle/RaffleParts.tsx
- src/modules/event-page/bento/modals/RaffleEntryDialog.tsx
- src/components/raffles/RaffleRedesignA.tsx
- src/modules/dancer-app/screens/home/RaffleCantCome.tsx
- prototype/raffle-job3/ (new)

## Six situations (draw and report each line; nothing here saves real data)
- Signed out: organiser screens keep the existing sign-in gate; the public raffle box and its message need no sign-in.
- No signal: a failed save keeps what was typed and shows the message in cases 2 and 4.
- Reload or Back: the drawing reads made-up data only; the unreachable-number message shows again on the next visit.
- Second save: nothing is saved by the drawing; the switch question is asked again only if the switch is still on.
- Account type: only organiser, team or admin see the switch and the list; the existing page refusal stays.
- Off or not loaded: raffle off means no raffle box; an unread switch shows no box.

## Report
List each case as drawn or not drawn (N of N), the head sha, spill and error results, and any screen you had to change outside the list above.
