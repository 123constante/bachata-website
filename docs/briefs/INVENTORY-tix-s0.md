# INVENTORY: ticket and order status words (tix slice 0, Website half)

Cited at the commit this branch started from (origin/main aa80433). Read-only survey of the code; admin app not available in this sandbox (NOT surveyed).

## Ticket status words
| Word | Where | Notes |
|---|---|---|
| Not on sale yet (draft) | tickets/ticketModel.ts:18; p3/v2/copy.ts:140 | |
| Not on sale (draft) | tickets/ticketModel.ts:847 | GAP: two spellings ("yet") |
| Paused | ticketModel.ts:20,849; p3/tickets/model.ts:88 | maps to "Not on sale" in new map |
| On sale | ticketModel.ts:19,895,1009 | |
| Sold out | ticketModel.ts:21,850,869; tickets/ticketCheckoutModel.ts:174; ticketCheckoutApi.ts:161; ticketBars.ts:22; EventStickyActionBar.tsx:156 | public page has its own copy |
| Closed | ticketModel.ts:22,851; ticketCheckoutApi.ts:164; ticketBars.ts:24 | GAP: public says "Closed"/"Sales closed", new map says "Ended" |
| Ended (promo expired) | p3/tickets/promo/promoModel.ts:35 | |
Moves: MOVE_LABEL ticketModel.ts:43 (Put on sale, Pause sales, Mark sold out, Close sales). Tones: STATUS_TONE :25.

## Order status words
| Word | Where | Notes |
|---|---|---|
| Paid / Refunded / Disputed | ticketModel.ts ORDER_TAG (now ticketStatus.ts) | |
| Part refunded | orderTagFor (now ticketStatus.ts) | derived |
| Waiting (pending) | OrderStatus type ticketModel.ts:223; senderModel.ts:205 is an access-request "Waiting" | GAP: pending shows the raw word "pending" today |
| Expired | ticketModel.ts:223 | GAP: raw word "expired" today |
| Refunded (own copy) | p3/r4/r4RefundModel.ts:52; tickets/ticketCardStatus.ts:50 | dancer side, second copy |

## Sheet fields (TicketSheetV2.tsx): name, free switch, price, quantity, early birds (date steps), early-bird count tier (flag ticketEarlyBird), error, busy.

Coverage: words found 10 ticket/order words (Not on sale, On sale, Sold out, Paused, Closed/Ended, Paid, Waiting, Refunded, Part refunded, Disputed, Expired = 11); mapped in new map 10 labels (Paused folds into Not on sale, Closed into Ended) / 11 found.
