# P468: tickets list invites "Add your first one" where nothing can be added or above refunds

Size: 2 files, 25 lines
Design: no new screen, no new words. Only hides one existing line in two states.

## Step 1, before building: INVENTORY

Write INVENTORY.md (in the PR description is enough): every state and option of the tickets list empty
area today (loading, error, rows empty x readOnly / allCancelled / refunds / hint / onSeeBuyers), from the
current Website code with file:line cited; the admin app and public page have no version of this line
(confirm by search). List GAPs. End the PR with a coverage count (states listed / states tested).

## Fault (seen on a real walk)

`src/modules/organiser/p3/tickets3/TicketList.tsx`, `TicketListView`: with no ticket rows it shows
"No tickets yet. Add your first one and people can buy it." even when

- `refunds` is passed (cancelled dates with orders to refund sit right under the line), or
- `allCancelled` is true (there is no Add button, and the hint above already says
  "Every date is cancelled, so these tickets are not on sale.").

## Change

In the `state.rows.length === 0` branch: render no empty line when `!readOnly && (refunds || allCancelled)`.
Everything else stays as it is, including "This event had no tickets." for `readOnly`, and the Add button
rules (refunds without allCancelled still shows "Add a ticket").

Note: `refunds` is only passed by `TicketList` when there is at least one cancelled date to show
(`refundNights.length > 0`), so checking the prop is enough.

## Tests

Add cases to `src/modules/organiser/p3/tickets3/__tests__/ticketList.matrix.test.tsx`:
rows empty x {plain, refunds, allCancelled, readOnly, readOnly + refunds}. Plain keeps the invite line;
refunds and allCancelled do not show it; readOnly keeps "This event had no tickets.".
The new cases must fail on the unfixed code.

No other files. No flag (copy fix on a screen already behind its own switches).
