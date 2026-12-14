# refunds-on-night: the refund block on a cancelled date of the event page

Branch: `claude/refunds-on-night` from main. Model: Opus (money). One PR.
Size: 5 files, 250 lines
Design: frozen owner mockup ev-c (cancelled date, refund all / refund one). Values below are copied from it.

## Gap
Weekly and one-off events open `v2/EditorV2.tsx`. Its cancelled date (`v2/NightBody.tsx`, the
`evp && date.lifecycle_status === 'cancelled'` branch) draws no refund block, so the owner can only refund order by
order from the Sold tile. The block exists as `r4/R4NightRefund.tsx` but only the old festival/course page draws it.

## Build (files under `src/modules/organiser/p3/` unless shown)
1. `src/lib/featureFlags.ts`: new flag `organiserRefundOnNight`, env `VITE_ENABLE_ORGANISER_REFUND_ON_NIGHT`, off by default.
2. `v2/NightBody.tsx`, cancelled branch only: when `organiserRefundOnNight && organiserTicketing && organiserCancelRefund`,
   draw the block directly under `NightCancelled`, whatever `soldCount` is (refunded orders must still list).
   - When the block draws (orders exist and the server answered this user), do NOT draw `children` (the Sold tiles).
   - When it draws nothing (manager, no paid order, still loading) `children` shows exactly as today
     (`soldCount > 0`). Do this with a fallback prop on the block, not a second query. Managers must keep what they see now.
   - On an error keep the existing error line with Try again, and also keep `children`.
   - Key the block by date id, so a message or open sheet never carries to another date.
3. `r4/R4NightRefund.tsx`: add a look variant used only by this call. The two existing callers render exactly as before.
   Money behaviour is NOT to change: same RPC, same `refundNight` / `refundOneOrder` calls, same expected pence and
   order count, same "changed", "unsure", partial and failure handling. No new money path, no server change.
4. A small css file for the variant, and one test file.

## Look of the variant (390px wide, px not rem, font as the page)
- No "Refunds, cancelled ..." heading.
- Line "9 orders to refund, £120": 20px/27px weight 800, color #1D0A03, margin 14px 0 8px.
- Button "Refund all £120" (the amount in the label): full width, 52px high, 15px weight 700, white on #B3261E, radius 14px, no border.
- After a success there is no line and no button when nothing is left: no "Nothing left to refund." under a success note.
- Success note "9 orders refunded." / "Maria refunded." ABOVE the line: 15px weight 600, color #17713A on #E6F4EA,
  radius 12px, padding 10px 12px, margin 12px 0, centred. Partial / unsure / changed messages also sit above the
  line but keep an error or neutral style, never green.
- Buyer rows: 56px high, 1px bottom border #E7E2DE, name 15px weight 700, "1 ticket, £10" 15px #6B5F57,
  right side text button "Refund" 15px weight 600 #B9481A (tap area at least 44px) or "Refunded" 15px #6B5F57.
  The "Also on other nights. Refund it on its own." note stays.
- Under the list: "All 9 orders show here." (1: "All 1 order shows here."), 13px #6B5F57.
- Keep the existing names (first name only). The confirm sheet stays as it is unless it differs from:
  title "Refund 9 orders, £120?" with Close, red button "Refund", white button "Keep".

## Tests (Vitest)
Flag off: cancelled branch identical to today (no refund read called). Flag on: owner with orders sees line, button,
rows, and no tiles; manager / no paid orders sees tiles as before; soldCount 0 with refunded orders still lists;
refund all sends the same arguments as the old block; double tap sends once; error keeps tiles and Try again.
Run the existing r4 refund tests unchanged.

## Report
In the PR body: anything left out and why.
