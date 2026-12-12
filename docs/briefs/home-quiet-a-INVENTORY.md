# Home quiet A: rate invite inventory

Current Website only (admin and the public page do not render it).

| # | Element | Today (file:line) | Today's words | Look D `rate` case |
|---|---|---|---|---|
| 1 | Wrapper `.rl` | RateInvite.tsx (wrapper, testid `rate-invite`) | none | kept, same testid |
| 2 | Box `.rl-intro` (2px ink border, stub fill, 12px pad) | RateInvite.tsx; rateList.css:3 | none | `.rq` row: top rule 2px ink, no box |
| 3 | `h4` | RateInvite.tsx; rateList.css:4 (21px) | Went out lately? | `.rq-text h4` 15px 800 |
| 4 | `p` | RateInvite.tsx; rateList.css:5 (14px) | Rate the dancing at the events you went to. | `.rq-text p` 12px muted |
| 5 | Link `rl-btn rl-primary` (testid `rate-invite-go`) | RateInvite.tsx; rateList.css:23-24 | Rate an event | `.rq-btn` outlined red pill 36px, same link `nightsTab()` |
| 6 | Mount behind `DANCER_RATE_ENABLED()` | poster/PosterHomePlain.tsx | n/a | unchanged |

GAP: none.

Coverage: 6 of 6 rate-invite elements covered.
