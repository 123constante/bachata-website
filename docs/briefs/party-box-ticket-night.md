Branch: claude/party-box-ticket-night
Size: 3 files, 60 lines
Brief-version: 1
Model: sonnet
Lane: normal

# WEBSITE: After-party box D1 -- every Home ticket carries its night id (occurrenceId)

The after-party box (next PR, D2) sits under the ticket stub on poster Home and calls `get_party_box_v1(p_occurrence_id uuid)`. Home's tickets (`CardTicket`, `src/modules/dancer-app/screens/tickets/model.ts`) do not carry the night id today. This PR adds it, and nothing else. No visual change. Work on a NEW branch from `main`. NEVER run `gh api`; read this brief with `git fetch origin brief/claude/party-box-ticket-night && git show FETCH_HEAD:docs/briefs/party-box-ticket-night.md`.

## Facts (checked on prod 2026-12-01, read-only)
- `my_ticket_order_qr_v1` (the after-pay `?o=` read) returns per ticket `'occurrence_id', COALESCE(t.occurrence_id, tt.occurrence_id)` -- string or null. `parseOrderQr` (`src/modules/tickets/myTicketsModel.ts` ~l.226-240) drops it today.
- `my_tickets_v1` rows already parse into `MyTicket.occurrenceId` (myTicketsModel.ts l.24/93), but `upcomingCardTickets` (`src/modules/dancer-app/screens/tickets/useTicketCard.ts` ~l.24-27) does not copy it into the CardTicket.
- `CardTicket = Omit<OrderQrTicket, 'qrToken'> & {...}`, so a field on `OrderQrTicket` reaches `CardTicket` by itself.

## What main lacks
- `grep -n "occurrenceId" src/modules/tickets/myTicketsModel.ts` shows only the MyTicket lines (24, 93); no OrderQrTicket field.
- `grep -n "occurrenceId" src/modules/dancer-app/screens/tickets/useTicketCard.ts` is empty.

## Files
- `src/modules/tickets/myTicketsModel.ts`
- `src/modules/dancer-app/screens/tickets/useTicketCard.ts`
- one test file: extend the existing parse test for `parseOrderQr` if one exists (grep `parseOrderQr` under `src/**/__tests__`), else `src/modules/dancer-app/screens/tickets/__tests__/ticketCardFallback.test.tsx`.

## Change
1. `OrderQrTicket` gets `occurrenceId?: string | null` (OPTIONAL, so every other builder of OrderQrTicket still compiles untouched). `parseOrderQr` sets it from `r.occurrence_id` with the same `str()` rule as MyTicket (non-empty trimmed string, else null). A malformed value never drops the row.
2. `upcomingCardTickets` copies `occurrenceId: t.occurrenceId` into each CardTicket. The order path (`r.tickets.map((t) => ({ ...t, ... }))` ~l.93) already spreads it -- confirm, do not duplicate.
3. Tests (table-driven): order QR row with `occurrence_id` string -> occurrenceId set; missing key / null / '' / number -> null and the row is KEPT; my_tickets row -> CardTicket.occurrenceId equals the MyTicket's.
4. PR body from the template (no TO FILL), title `feat(dancer-app): Home tickets carry their night id for the after-party box (flag-free plumbing)`. Handover words in the PR body; add NO file under docs/.

## Do not touch
Anything that renders. PosterHome*, PosterStubs, TicketCard, supabase/**, workflows, scripts/**, .env*.

## Done when
`npx vitest run src/modules/tickets src/modules/dancer-app/screens/tickets` green (paste counts); `npm run typecheck` clean; `npm run check:mojibake` clean; PR open from claude/party-box-ticket-night to main.
