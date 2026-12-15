# INVENTORY match-selling fix-e (flag organiserMatchSelling)

| # | Sheet / element | File:line | Change |
|---|---|---|---|
| 1 | Price pop-up root, panel, `.txt`, `.txt b` (class `tk-sheet`, flag-on only: PriceSheet.tsx:243) | src/modules/organiser/p3/v2/tickets-sheet.css:2-3 | explicit Inter Variable face |
| 2 | Raffle sheet root + buttons/chips (class `p3-sheet-match`, flag-on only: RaffleSheet.tsx:78) | src/modules/organiser/p3/theme/p3.css:189-190 | Inter Variable face |
| 3 | Raffle sheet header (Sheet.tsx:34 `.p3-sheet-head`, close link) | p3.css:191-192 (min-height 44 -> 40, matched only) | header 40 tall |
| 4 | Ended header sub line `.tix3-se-sub` (TicketList.tsx:115) | src/modules/organiser/p3/tickets3/ticketList.css:79 | block, line-height 16.2px |

Hypothesis check: correct for the raffle (Sheet portals under `.p3-theme`, not `.tix3-se-scroll`, which alone sets Inter Variable at ticketList.css:73). For the price sheet the panel already set Inter Variable via people.css, but `.txt` / `b` were not pinned, so they are now pinned explicitly (flag-on class only). Sold sheet untouched.

GAPs: no live flag-on browser walk possible here (flag off in prod, needs organiser auth). Pixel values not re-measured.
Coverage: 4 of 4 elements touched; 3 fixes, 0 unmapped.
