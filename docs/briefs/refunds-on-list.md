# refunds-on-list: refund button per cancelled date on the tickets list

Branch: `claude/refunds-on-list` from main. Model: Opus (money). One PR.
Size: 5 files, 250 lines
Design: frozen owner mockup tickets-ended-kit (values below are copied from it). Owner click 2026-12-14
"Date by date": each cancelled date has its own refund button.

Never run `gh api`. Do not edit `v2/EditorV2.tsx` or `v2/V2Sheet.tsx`.

## Gap
The tickets list (`tickets3/TicketList.tsx`, route `events/:seriesId/tickets`) shows nothing about refunds, and the
event page cannot open a past cancelled date.

## Inventory first
Before building, write `docs/handover/INVENTORY.md`: every field, state and option the tickets list and a cancelled
date's refunds show today, with file:line from the admin app, the current Website and the public page, GAPs listed,
and end with a coverage count (kept / changed / missing).

## Build (files under `src/modules/organiser/p3/` unless shown)
1. `src/lib/featureFlags.ts`: new flag `organiserRefundOnList`, env `VITE_ENABLE_ORGANISER_REFUND_ON_LIST`, off by
   default. Active only with `organiserTicketing && organiserCancelRefund` as well.
2. `tickets3/TicketList.tsx` + a small new component file: under the ticket cards (also on an ended / cancelled
   event, and with no tickets), one row per cancelled date from `cancelledNightsOf(dates, today)`
   (`r4/r4RefundModel.ts`) that has `ordersToRefund > 0`. Read with the same function and the same react-query key
   that `R4NightRefund` uses. A manager, no paid order, or loading draws nothing. A read error draws one line with
   Retry (reuse `REFUND_COPY.error` / `retry`), once, not per date.
3. Row: the date (`fullDate`), small line "This date is cancelled", then the button
   "9 orders to refund, &pound;120" (1: "1 order to refund, &pound;10"; reuse the model's line text).
4. Tapping it shows, on the same route, the existing refund block for that date:
   `<R4NightRefund look="night" ... />` keyed by date id, with a "&larr; Back" control and the date as title.
   Back returns to the list; phone Back must too (use router state, not a new route). After refunding all, the
   list no longer shows that date's button.
5. Flag off: the list renders exactly as today and no refund read is made.

Money behaviour is NOT to change: no edit to `refundNight` / `refundOneOrder`, their arguments, the RPCs or
`R4NightRefund`'s money handling. No server change.

## Look (390px, px not rem, font as the page)
- Row: min-height 56px, border-bottom 1px solid #e8e2dc; date weight 700 15px; small line #6b5f57 weight 500 13px.
- Button: full width, min-height 52px, radius 16px, background #b3261e, white, weight 700 15px, centred, no border,
  margin 10px 0.

## Tests (Vitest)
Flag off: no read, list identical. Flag on: owner with orders on two cancelled dates sees two buttons with their own
counts; past cancelled date within the lookback is listed; manager / zero to refund sees none; tap opens the block for
that date only; Back returns; existing ticket list and r4 refund tests pass unchanged.

## Report
In the PR body: anything left out and why.
