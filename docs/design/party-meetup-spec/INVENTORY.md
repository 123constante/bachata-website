# Party meet-up: mockup cases

Every case except the emails (`e-*`) and the admin page (`a-*`), which belong to the admin repo. Each was opened in a browser at 390x844 with contract-shaped fake replies and put next to its png.

**Coverage: 26 of 32 match.** The other 6 differ on purpose, because the contract does not send what the mockup draws.

| Case | Screen | Result |
|---|---|---|
| t-none | Tonight, nobody yet | match (1) |
| t-one | Tonight, a few in | match (1) |
| t-many | Tonight, chat open, many | match (1) |
| t-out | Tonight, signed out | match (1) |
| t-back | Tonight, came back | match (1) |
| n-join | Nights, join | match (2) |
| n-in | Nights, you are in | match (2) |
| n-open | Nights, chat open | match (2) |
| h-join | Home row, join | match (2) |
| h-in | Home row, you are in | match (2), after fixing the strip font |
| h-open | Home row, chat open | match (2) |
| c-none | Chat, no picks | match |
| c-one | Chat, a few picks | match |
| c-many | Chat, many picks | match, after fixing the post width |
| c-closed | Chat, closed | match |
| c-menu | Chat, menu | match |
| c-draft | Chat, half-typed | match |
| c-same | Chat, typed twice | match |
| wp-none | Which party, none listed | match |
| wp-one | Which party, one | differs: no faces on "Not sure yet" |
| wp-many | Which party, many | differs: no faces on "Not sure yet" |
| wp-hidden | Which party, party hidden | differs: says "Your party", not its name |
| w-none | Where, no place yet | match, after fixing the post width |
| w-one | Where, one place | match, after fixing the post width |
| w-many | Where, many places | match, after fixing the post width |
| w-closed | Where, closed | match |
| p-one | Plan set, one place | differs: PLAN SET sits right under its Where post |
| p-many | Plan set, many places | differs: same |
| p-closed | Plan set, closed | differs: same |
| s-ok | Stop emails, stopped | match (1), after a first screen with a button |
| s-old | Stop emails, old link | match (1), after the same first screen |
| s-bad | Stop emails, bad link | match (1), after the same first screen |

1. The live site's own row of links (Organisers, Venues, Community) sits under the header. The mockup leaves it out. It is on every page today and was not touched.
2. The live page around the card (rate list, tickets, Switch button) is not in the mockup and was not touched.

Not compared: the green "online" dots on the faces, which need a live connection.
