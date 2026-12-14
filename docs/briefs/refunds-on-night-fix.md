# refunds-on-night fix batch: review findings on PR #3227

Branch: `claude/refunds-on-night` (existing, PR #3227 open; merge nothing). Model: Opus (money). Same PR.
Size: 3 files, 60 lines
Design: frozen owner mockup ev-c; the drawn state (weekly, every sale paid) must look exactly as it does now.

Files under `src/modules/organiser/p3/`. No change to money behaviour. Do not edit `v2/EditorV2.tsx`.

## Inventory first
Before building, write `docs/handover/INVENTORY.md`: every field, state and option the cancelled date shows today
(weekly and one-off), with file:line from the admin app, the current Website and the public page, GAPs listed, and
end with a coverage count (kept / changed / missing).

## Fix
1. `v2/NightBody.tsx`, cancelled branch, one-off events: `children` there also holds `OneOffRows` (name, date, music,
   organisers, end card), which vanish when the block draws. For `oneOff` pass no fallback to the block and keep
   `soldCount > 0 && children` under it, as on main.
2. Weekly, date that also has free sales: the server lists only orders with money, so the free guests become
   unreachable. When `soldCount` is greater than the sum of `tickets` over the listed orders: keep `children` under
   the block (never draw them twice) and the foot line reads "All 3 paid orders show here." ("All 1 paid order shows
   here."). Otherwise unchanged. If a listed order has unknown `tickets`, treat as not greater.
3. `r4/R4NightRefund.tsx`, night look only: a refunded row prints the ticket count only ("1 ticket"), no "£0".
4. Night look only: after a successful Refund all, do not show the old line and red button while the list is still
   being re-read: `head = !(said?.ok && (!b.allOn || q.isFetching))`.

## Tests
Add: one-off cancelled date with a paid order keeps the one-off rows; date with paid and free sales keeps the tiles
and says "paid"; refunded row has no "£0"; per-order refund success. Run the existing r4 refund and event-page tests.

## Report
Update the PR body text in `docs/handover/handover-refunds-on-night.md` (you cannot call gh).
