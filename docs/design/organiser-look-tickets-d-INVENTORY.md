# Inventory: organiser look, tickets part D (prices, early bird, promo, Tickets tab)

Flag `organiserLookTickets` (VITE_ENABLE_ORGANISER_LOOK_TICKETS), OFF. Rules added to `tickets/look.css` (part C is on main), all under `.tix-look-page`.

| File:line | Touches | New look sets |
|---|---|---|
| PriceSteps.tsx (3 `<section data-testid="tix-steps">`) | scope | class `tix-look-page` when flag on |
| PriceSteps.tsx `<h4 class="p3-field">` | colour, size | #1d0a03, 16px/600 |
| PriceSteps.tsx `.p3-note/.p3-row-s` | colour | #5f5248, 16px |
| PriceSteps.tsx `.p3-in`, `.p3-btn*` (TAP minHeight 44 inline, kept) | radius, size, colour | 15px, 52px / 44px small, orange #f0703a, quiet white |
| PriceSteps.tsx `.p3-error/.p3-danger-t` | colour | #9a1c1c |
| PromoSection.tsx:22 section, `.p3-h2`, `.p3-card`, `.p3-row`, tags | scope, size, radius | 22px heading, 20px card, 56px rows, tag ok/warn |
| TypeSheet.tsx | none edited: panel is a StackSheet, already `tix-look` (part C); inline styles carry only minHeight 44 / underline, no colour | n/a |
| TicketsV2.tsx:85 root, `.ttl .sub .tcard .btn .inl .v2-tag .warn .err` | scope, colour, size, radius | page white, 28px headline, 20px cards, 52px button |

GAPs: TypeSheet needed no edit (no #C2410C inline; none found in the four files). Coverage: every class listed above is covered by a rule. Old accent #C2410C appears in none of the four files nor in look.css.
