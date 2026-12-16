# BRIEF: Pause until a date, W8b fix 2 (day-only blocked rows must open the orders list)

Brief-version: 1
Design: https://claude.ai/artifact/SWMpAshV7Uce2xm38kaEBR (mockup v6 blocked sheet; layout unchanged, only where the day-only row goes)
Size: 5 files, 100 lines
Repo: 123constante/bachata-website. Work ON the existing branch claude/pause-until-w8b (open PR #3332); first merge origin/main into it. Push and report. Never merge or approve.
Behind the existing switch flags.pauseUntil (OFF = unchanged). No new switch.

## Inventory first
Before building, write INVENTORY.md content as an "INVENTORY" section in docs/handover/pause-until-w8b.md: every field, state and option of the blocked sheet (admin app, current Website, public page), every host of the sheet and where each row kind leads, file:line cited, GAPs listed, ending with a coverage count.

## Problem (review FAIL, HIGH)
A day-ticket-only row (occurrenceId null) calls onSeeTickets, which navigates to /events/:id/tickets. With ticketEditorV3 on that is tickets3/TicketList.tsx, which offers "See who bought" only when lifecycle is 'ended'; with it off it is TicketsV2, which has no refund code. So "Refund those day tickets first" points at a control that is not on screen.

## Fix
The day-only row opens the existing orders list with its refund sheet: `<TicketsEntry seriesId={...} startOn="orders" onOrdersClose={...} />` (p3/tickets/TicketsEntry.tsx, lazy-load it as TicketList.tsx does). It must work from BOTH hosts of the blocked sheet (v2/useEventStatus.tsx and v2/PausedCard.tsx) and with ticketEditorV3 on or off. Closing the orders list returns to the event screen without a stuck overlay or a locked page. Night rows and the "Go to those dates" button are unchanged. If flags.organiserTicketing is off, keep the row as plain text.

Verify in code, and write in the handover, that the orders list shows a day-ticket order with no night and that its refund action is enabled for it. If it cannot refund it, STOP and report; do not invent a refund path.

If every row is day-only and there is no way to open orders, the sheet must still not dead-end (the "pick another" button is enough).

## Tests
Day-only row click opens the orders list (both hosts); night row behaviour unchanged. Run new tests against the unfixed code first: they must fail.

## Files
- src/modules/organiser/p3/v2/EventStatusSheets.tsx
- src/modules/organiser/p3/v2/useEventStatus.tsx
- src/modules/organiser/p3/v2/PausedCard.tsx
- src/modules/organiser/p3/v2/__tests__/pauseUntilW8b.test.tsx
- docs/handover/pause-until-w8b.md
