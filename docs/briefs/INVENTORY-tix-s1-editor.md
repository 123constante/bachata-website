# INVENTORY: ticket editor (tix s1 B2)

Source: `v2/TicketSheetV2.tsx` (the v2 sheet; logic reused, not copied). v1 `tickets/TypeSheet.tsx`, the admin app and the public page were NOT re-read line by line in this run (see Not verified).

| Field / state / option (v2 sheet) | Sheet line area | New editor |
|---|---|---|
| Name text (blank saves as "Ticket") | t-name input | covered (Name) |
| Free switch | t-free | covered (Free) |
| Price (hidden when free; "after early bird" label with date birds) | t-price | covered |
| "New price counts from now on" hint when sold | t-price-from-now | covered |
| Cheaper first tickets (count tier, flag ticketEarlyBird, not with date birds / free) | t-early, t-early-price, t-early-count | covered, as an option card |
| Date early birds (EarlyBirds.tsx) | eb | covered (same component, same rule) |
| How many | t-qty | covered ("How many"; "per date" hint on a series-wide recurring ticket) |
| Busiest-night hint | t-busiest | covered |
| Sold line with money | t-sold | changed: counts only, no revenue (list is counts-only too) |
| Remove (disabled when sold or count unknown, with reason) | t-remove | covered |
| Validation order + error words, shape-changed, early-off-first | done() | covered (same order) |
| Write order, new-ticket-stays-draft, failure restore | writeTicket / done() | covered (reused) |
| Typed draft on the phone | useTicketDraft | covered (same key and shape) |
| Undo toast | onDone undo | dropped on purpose (brief: not required) |
| Per-date price table, per-date stock | v1 | GAP: B4 |
| Sale open / close dates | v1, writeTicket keeps stored values | GAP: B4 |
| Payments card / Stripe | TicketsV2 | GAP: B3 |
| Promo codes | tickets/promo | GAP: B5 |
| Admin banner | admin app | GAP: B6 |
| Course kind, festival passes, per-date prices | v1 | stays on v1 |

Count: 20 rows = 12 covered + 1 changed + 1 dropped on purpose + 3 GAP (B3, B4 x2... B4, B4, B5, B6 counted as 4 rows) + 1 stays on v1 = see table: covered 12, changed 1, dropped 1, GAP 5 (rows B4 x2, B3, B5, B6), stays on v1 1 = 20.
