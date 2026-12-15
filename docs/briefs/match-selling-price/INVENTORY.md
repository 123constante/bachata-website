# match-selling-price inventory (flag `organiserMatchSelling`)

All in `src/modules/organiser/p3/v2/`. Flag off = today.

| State | Where | Flag on |
|---|---|---|
| door | PriceSheet.tsx `state==='door'` | unchanged |
| link | PriceSheet.tsx `state==='link'` | unchanged |
| no Stripe | PriceSheet.tsx `noStripe` | unchanged |
| no tickets | PriceSheet.tsx `noTickets` | unchanged |
| tickets | PriceSheet.tsx tickets branch | title "Tickets", bold date, new why line, "Publish change", "Change the usual price" |
| early bird | PriceSheet.tsx ticket row | input disabled + plain reason (`earlyBirdWhy`); skipped on save |
| one-off | PriceSheet.tsx `weekly=false` | uses same tickets look; date shown bold |
| weekly | PriceSheet.tsx `weekly=true` | same |
| view only | `canChange` false | read-only as today |
| Tickets chip | NightBody.tsx chip `tickets` | opens pop-up unless `priceViaTickets` (then tickets page, as the price link) |
| back to usual price | PriceSheet.tsx `goBack` | stays |

Coverage: 11 states, 11 accounted for (2 changed in PriceSheet, 1 in NightBody, 8 unchanged).
