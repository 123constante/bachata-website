# INVENTORY match-selling fix D (four small fixes)

| Spot | Where | State before | Change |
|---|---|---|---|
| Ended hint | src/modules/organiser/p3/tickets3/ticketList.css:83 | no line-height, box short of 60.5px | `line-height: 20.25px` |
| Ended tag | tickets3/TicketList.tsx:119, css:76 (margin-left 6px already) | name and tag joined ("EarlyEnded") | `{' '}` between name and tag |
| Raffle title | events/raffle/RaffleSheet.tsx:17 | long `night.dayLabel` | `shortDay(night.date)` when flag on |
| Price date weight | v2/PriceSheet.tsx:220, v2/tickets-sheet.css:5,9 | 700 rule present, rendered regular | stronger scoped selector (p.txt > b), cause not measurable in sandbox |
| Publish gap | v2/tickets-sheet.css; people.css:35 `.btn` margin 10px | 20px | `.btn.pri { margin-top: 0 }` in matched sheet |

GAPs: admin app and public page not available in this sandbox; the date-weight override rule was not found by grep (no `b`/`.txt` weight reset in v2.css, look.css, people.css), so the fix wins by specificity and is unmeasured in a browser.
Coverage: 5 of 5 listed spots handled; 1 unmeasured.
