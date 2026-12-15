# INVENTORY: night price pop-up (PriceSheet.tsx), flag organiserMatchSelling

| State | Title / date | Fields | Buttons / links | Change for ended |
|---|---|---|---|---|
| tickets | title Tickets, date line (~L221) | one input per ticket | Publish change, Back to usual, Change the usual price | view-only: date, matchOver line, readOnly inputs, Close |
| door | long date (`only`), ~L128 | door input | Done, back, usual link | view-only: date, matchOver line, readOnly input, Close |
| link | text only | none | change link, usual link | unchanged (no price saved) |
| noStripe | text | none | set up / own site | unchanged |
| noTickets | text | none | add first ticket | unchanged |
| loading | text | none | none | unchanged |

GAPs: a past night of a still-live event is not covered (server refuses it as night_past).
Coverage: 6 of 6 states listed, 2 changed.
