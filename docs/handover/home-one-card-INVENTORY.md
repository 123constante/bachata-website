# Home ticket section: inventory (flag VITE_ENABLE_HOME_ONE_CARD)

Files are under `src/modules/dancer-app/screens/home/poster/` (line numbers at main bdba181 before the change).

| # | State / field today | Where | Today's words | One-card replacement (mockup case) |
|---|---|---|---|---|
| 1 | Valid single ticket stub | PosterStubs.tsx Stub | "Admit one", big "1/1", "for you", type name, "Door code" + code | 1 ticket: title, short date, type name, door code |
| 2 | Several tickets fanned | Stub in fan | "Admit one", "k/n", "for a friend" | Spread (3): red "k of n" |
| 3 | Folded pile | Stub pile | red chip "N tickets", "This one is yours" | Pile (3): "N tickets · this one's yours" |
| 4 | Ticket type name | Stub .tt | `typeName` | Mixed types: unchanged |
| 5 | Long event title | PosterHomePlain nameClass `.ename.long` | hero only | Long title: 2-line clamp in card |
| 6 | Event is today | PosterHomePlain kick (inDaysLabel "tonight") | kicker | Tonight: red "TONIGHT ·" before date |
| 7 | Refunded / cancelled | Stub vstamp + vnote | "Refunded", "Cancelled", ticketStatusLine | Refunded, Cancelled: same stamps and words |
| 8 | Used / past | Stub vstamp ink | "Used · checked in", "Past" | Used, Past: same, ink stamps |
| 9 | Loading (plain Home) | PosterHomePlain:88 | "Loading…" | Loading: ghost bars, no words |
| 10 | Loading ghost (after-pay) | GhostStub | "Admit one", "Door code" | Loading: ghost bars, no words (shared component, so ON also changes it there) |
| 11 | Hero kick/title/date over ticket | PosterHomePlain:96-103 | "Friday · in 8 days", title, date | removed (card carries them) |
| 12 | After-pay Hero stamp/name/date | PosterHome Hero | "You're booked" stamp, name, date | "You're booked." line under card; finished keeps "Last night out" only |
| 13 | Missing / bad date | n/a | hero hides date | date line omitted, never "Invalid" |

GAPs: none for the ticket card. Left unchanged on purpose: no-ticket next-night hero, hints, party picker, profile nudge, rate box.
Coverage: 13 states found, 13 covered (11 mockup cases + 2 shared-component/edge rows).
