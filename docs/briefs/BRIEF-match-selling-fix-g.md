# BRIEF match-selling fix G: the night price pop-up is view-only on an ended event (flag organiserMatchSelling, flag off in prod)

Size: 3 files, about 90 lines

Design: frozen mockup case "price" (spec match-selling price pop-up) plus the existing ended tickets list look; no new visual, view-only variant of the matched price sheet

Branch: claude/match-selling-fix-g (new, from main). One PR. Every change must sit inside flag-on branches only (NightPriceSheet renders NightPriceSheetEarly with `matchSelling` only when flags.organiserMatchSelling is on, see src/modules/organiser/p3/v2/PriceSheet.tsx about line 253). Flag-off output must stay identical. Add handover docs/handover/match-selling-fix-g.md.

Files (the only ones to touch): src/modules/organiser/p3/v2/PriceSheet.tsx, src/modules/organiser/p3/v2/copy.ts (one new line in the V2.priceSheet block, next to matchWhy), src/modules/organiser/p3/v2/__tests__/matchSellingPrice.test.tsx (extend). Do not touch NightBody.tsx, NightCard.tsx, EditorV2.tsx, TicketList.tsx, eventState.ts, people.css, tickets-sheet.css, shared Sheet.tsx.

BUG: on an ended event, the night page link 'This night's price' opens the price pop-up with editable fields and 'Publish change', while the Tickets list for the same ended event says 'This event is over, so its tickets cannot be changed.' (TicketList.tsx line about 174, readOnly=ended).

WANTED (decision made: view-only pop-up, because the link is rendered in two places NightBody and NightCard and hiding it would touch both): when matchSelling is on AND the event is ended, the pop-up shows the same title and date line, the prices as read-only values, ONE plain line, and only the Close control. No 'Publish change', no Done, no 'Back to the usual price', no 'Change the usual price' link, no editable input.

PREDICATE (no second copy): the Tickets list decides ended with `eventLock(ws.series.lifecycle_status) !== null` (TicketList.tsx line about 133, imported from src/modules/organiser/shared/eventState.ts). In NightPriceSheetInner compute `const over = !!matchSelling && eventLock(s.lifecycle_status) !== null;` with that same import. Do not re-derive it from the status words.

INVENTORY first: before editing, write docs/handover/INVENTORY.md listing the states and elements of the price pop-up touched (tickets, door, link, noStripe, noTickets, loading: title, date line, fields, buttons, links) with file:line cited, GAPs listed, and a coverage count (kept short).

Steps:
1. copy.ts: add `matchOver: 'This night is over, so its price cannot be changed.'` to the priceSheet block (plain ASCII, no raw Unicode punctuation; if any punctuation beyond . , ' is needed use HTML entities such as &mdash; in JSX).
2. PriceSheet.tsx: pass `over` down into PriceSheet through a new optional prop `readOnlyOver?: boolean` (set only from NightPriceSheetInner). In PriceSheet, when readOnlyOver is true:
   - state 'tickets': render the date line, then the one line P.matchOver (same small grey style as P.matchWhy, replacing the matchWhy line), then each ticket as a disabled/readOnly input (existing readOnly/aria-readonly pattern) showing its current price; no error line, no price-done button, no goBack, no usual link.
   - state 'door': date/long line, the one line, the door price in a readOnly input; no Done button, no back button, no usual link.
   - states 'link', 'noStripe', 'noTickets', 'loading': unchanged (they have nothing editable that saves a price); but still add no new buttons.
   - The sheet's own Close (closeWord 'Close') stays so the person can leave. If the sheet has no Close when matched, make sure one exists.
   Typed input is never lost: nothing is typed on an ended night, so no change to the save paths.
3. Tests, extend matchSellingPrice.test.tsx with a matrix: lifecycle {live, ended, archived} x flag {on, off} on a one-off night in state 'tickets' (and one door-mode case): flag on + ended or archived: no testid price-done, no price-back, no price-usual-link, the matchOver line is shown, inputs are readOnly, Close present; flag on + live: Publish change present, fields editable, no matchOver line; flag off + ended: identical to today (Done present, no matchOver line, no change). Use the same mocks as the existing tests in that file.
4. Handover docs/handover/match-selling-fix-g.md: what changed, the predicate source, and one honest line: a past NIGHT of a still-live event is NOT covered here (the server already refuses it as night_past with a plain line); say so.

Do not touch: Publish change styling, matchWhy line, the Sold sheet, the raffle sheet, guest sheet.

Acceptance: unit tests pass in CI; flag-off snapshot/behaviour unchanged; `eventLock` is imported, not copied; no raw Unicode punctuation in JSX; PR body has the exact labels: `## Verified on real data` with `- Shapes surveyed:`, `- Checks run:`, `- NOT verified:`, and `## Phone QA` with `- Sizes checked:`, `- Walked:`, `- Not verified:`.
