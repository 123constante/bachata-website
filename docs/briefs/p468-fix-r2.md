# P468 fix r2: invite line decided by refund rows actually shown

Work on branch `claude/p468-empty-tickets-line` (PR 3247, head 9af9590a9). Never run `gh api`.

Size: 3 files, 45 lines
Design: https://claude.ai/artifact/EpsTwuNy3LtjRZBqegw4WF (tickets list, existing empty line only, no layout change)

## Inventory first
Before coding write docs/handover/p468-r2/INVENTORY.md: every state of the tickets list empty area (no tickets, refunds
loading / error / rows / none, manager, all cancelled, event over) with file:line, GAPs listed, and end with a coverage
count "covered N of N".

## Fault (review FAIL)
`TicketList.tsx` hides "No tickets yet..." whenever a `refunds` element exists. `TicketListRefunds` draws null when no
cancelled date has paid orders, while loading, and for a manager. So a series with no ticket types, one cancelled date
with no orders and other dates on loses the line.

## Fix
- `TicketListRefunds.tsx`: new optional prop `empty?: ReactNode`. When there are no refund rows, no failed read and no
  query still waiting for its first answer, return `empty ?? null`. Waiting = draw nothing. Rows or error = as now.
- `TicketList.tsx` (`Loaded`): pass `empty` = the existing `<p className="tix3-empty" data-testid="tix3-empty">` invite
  line, only when state is ready with zero rows, not `ended`, not `cancelledAll`. `TicketListView` keeps its current
  condition (hides its own line when `refunds` is passed). Keep the words in one place (one const, no second copy).
- Read-only text "This event had no tickets." unchanged.

## Tests (must fail on 9af9590a9)
Test `TicketListRefunds` itself with mocked summaries: zero orders shows `empty`; manager (`not_allowed`) shows
`empty`; loading shows nothing; orders to refund shows rows and no `empty`; read error shows error and no `empty`.
Replace nothing else in the existing matrix test.

## Done
CI green apart from the `gate` label check. Commit subject ends with the worker-done marker.
