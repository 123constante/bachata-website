# INVENTORY: match-selling-ended

| # | Difference | Where | Shown when | Test |
|---|---|---|---|---|
| 1 | Top row: "&lsaquo; My events" link left, "Finished" tag right | TicketList.tsx `TicketListSellEnded` | flag + lifecycle ended | sellEndedMatch.test.tsx |
| 2 | Centred event name, small "Tickets" under | same | same | same |
| 3 | Cards per spec, "Ended" tag, not tappable | same + ticketList.css `.tix3-se-*` | same | same |
| 4 | Line "£10 · 40 of 40 sold · sales closed Fri 4 Dec" (parts dropped when missing) | ticketListModel.ts `shortClosed` | same | same |
| 5 | Hint below cards | `TicketListSellEnded` | same, even if organiserMatchEventPage off | same |
| 6 | "See who bought" button below hint | TicketList.tsx `canSee` | same, even if organiserMatchEventPage off | same |

Coverage: 6 of 6.
