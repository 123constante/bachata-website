# sell-ended-words inventory

All rows behind `flags.organiserMatchEventPage`; flag off = unchanged.

| # | Lands in | Shows when | Test |
|---|----------|-----------|------|
| 1 | `tickets3/TicketList.tsx` (`hint`, `onSeeBuyers`, `Loaded`) | series ended: hint above cards; archived: `eventLock` text; "See who bought" (ended only) opens `TicketsEntry startOn="orders"` (same role rules as that screen) | `tickets3/__tests__/sellEndedWords.test.tsx` |
| 2 | `tickets3/TicketList.tsx` (`cancelledAll`) | not ended, lifecycle cancelled or `allNightsCancelled(dates)`: cancelled hint, no Add button | same |
| 3 | `events/raffle/raffleModel.ts` `story()` cancelled | cancelled night | same |
| 4 | `events/raffle/RaffleParts.tsx` `SeriesSwitchCard` | admin-locked raffle: `p3-note` line replaces chip | `events/raffle/__tests__/sellEndedLock.test.tsx` |

Coverage: 4 of 4.
