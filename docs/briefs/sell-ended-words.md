# sell-ended-words: ended and cancelled states on the sell screens

Branch: `claude/sell-ended-words` from main. Model: Sonnet. One PR.
Size: 5 files, 150 lines
Design: frozen owner mockup, quoted word for word below (screens "Event finished", "All dates cancelled", "Raffle, date cancelled", raffle switched off). No new screens.

## Inventory first
Before code, write `docs/briefs/sell-ended-words/INVENTORY.md`: one row per change below (file:line it lands in, condition that shows it, test that covers it), then a coverage count "N of 4".

## Changes (all behind `flags.organiserMatchEventPage`; flag off = byte-for-byte behaviour as today)
Files are under `src/modules/organiser/p3/`.

1. `tickets3/TicketList.tsx`, event finished (today `ended` true): above the cards show the hint (class `tix3-hint`)
   "This event is over, so its tickets cannot be changed." For any other reason `eventLock` returns, show the text `eventLock` returns.
   Below the cards, a main button "See who bought" that opens the existing buyer list / sales report for this series
   (look in `tickets/SalesReport.tsx` and how other screens open it; respect the same role rules as that screen).
   If no existing component can be opened with simple wiring, leave the button out and say so in the PR body. Do not build a new screen.
2. `tickets3/TicketList.tsx`, series not finished but every date cancelled (`allNightsCancelled` in `v2/eventStatusModel.ts`,
   or the series lifecycle is cancelled): hint "Every date is cancelled, so these tickets are not on sale." instead of the line above,
   and no "Add a ticket" button. No refund button here (separate job).
3. `events/raffle/raffleModel.ts` cancelled case: body "This date is cancelled, so it has no raffle." (title stays "No raffle").
4. `events/raffle/RaffleParts.tsx` admin-locked raffle: instead of the chip "Switched off by admin" show
   "Switched off by Bachata Calendar. Message us to change this." as a note line (class `p3-note`) under the switch row.

## Tests
One vitest file for the four changes, each flag on and flag off. Update existing tests only where they assert the old words.
Use HTML entities, not raw Unicode punctuation, in JSX.

## Report
List in the PR body anything left out and why.
