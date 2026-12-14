# refunds-on-night fix 2: free guests after refunds, and the red knip check on PR #3227

Branch: `claude/refunds-on-night` (existing, PR #3227 open; merge nothing). Model: Opus (money). Same PR.
Size: 3 files, 25 lines
Design: frozen owner mockup ev-c; the drawn state (weekly, every sale paid) must look exactly as it does now.

No change to money behaviour. Do not edit `v2/EditorV2.tsx`.

## Inventory first
Append to `docs/handover/INVENTORY.md`: for the weekly cancelled date, when the Sold tiles stay under the block, with
file:line, GAPs listed, and end with the coverage count (kept / changed / missing).

## Fix (paths under `src/modules/organiser/p3/`)
1. `r4/R4NightRefund.tsx`, night look: `freeToo` compares `soldCount` with listed tickets. `soldCount` counts only
   paid orders, the list also holds refunded ones, so a date with refunded orders plus free guests hides the free
   guests. Replace with the server's answer: `freeToo = data.freeOrdersToEnd > 0` (already parsed in
   `door/refundData.ts`). Remove the `soldCount` prop from the block and from `v2/NightBody.tsx` if nothing else uses it.
2. CI `knip` is red: `NIGHT_LOOK_COPY` is exported but unused outside its file. Drop the `export`.

## Tests
One case: a refunded order plus one free order keeps the tiles and the foot says "paid". Keep the other tests passing
(update mocks to send `free_orders_to_end`). Run `node scripts/check-knip.mjs`.

## Report
Update the PR body text in `docs/handover/handover-refunds-on-night.md` (you cannot call gh).
