# match-selling-fix-c inventory

Tickets chip tap, flag `organiserMatchSelling` on (`v2/NightBody.tsx:315`):
- `waysInV2` and no on-sale ticket on the night (`priceViaTickets`): opens the Tickets screen via `onOpenTickets`. Unchanged.
- Otherwise: `setSheet('price')` -> `NightPriceSheet` (`v2/PriceSheet.tsx`, flag on -> `NightPriceSheetEarly`, `matchSelling`) -> `PriceSheet`. State door / link / noStripe / noTickets / tickets / loading.
- The matched sheet WAS reached for a normal live night (it showed "Publish change"). Routing is correct; the bug was look only: `V2Sheet` default chrome (grab handle, round x), `.btn.pri` orange, `.lnk` centred, and "All ticket settings" on one-off nights.

Differences fixed (tickets state, flag on only): text Close (`closeWord`), no grab handle, title left, short date "Fri 18 Dec", ink "Publish change", left orange "Change the usual price" (was "All ticket settings" for one-offs), via `pm-sheet tk-sheet` + `tickets-sheet.css`.
Kept: door/link/noStripe/noTickets/loading states keep the old sheet (spec only covers the tickets sheet).
Spec vs brief: spec shows input border 1px rgb(185,173,162); brief said 2px. Spec wins (1px).
Coverage: 1 state restyled of 6; save/undo/back logic untouched.
