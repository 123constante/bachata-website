# match-selling-fix-a inventory

| # | Difference | Change (file) | Test |
|---|------------|---------------|------|
| 1 | Ended screen not bold. Cause: `.tix3-se-scroll` inherited a face with no bold; Sold pop-up sets "Inter Variable" itself | `p3/tickets3/ticketList.css` `.tix3-se-scroll` font shorthand | sellEndedMatch.test.tsx |
| 2 | Side inset doubled (x=32 vs 16); live-again card inset | `ticketList.css` padding 10px 0 20px; `p3/r4/r4EventsMatch.css` `.r4me-fin .r4me-bout` | sellEndedMatch.test.tsx (padding); live-again: walk only |
| 3 | Hint w600 drawn regular, same cause as 1 | same rule as 1 | sellEndedMatch.test.tsx |
| 4 | Sold rows lack 1px rule | `p3/v2/nightHub.css` `.sold-row` border-bottom | soldSheet.test.tsx |
| 5 | Placeholder colour | `nightHub.css` `.sold-find::placeholder` | soldSheet.test.tsx |
| 6 | Unstable buyer order | `p3/v2/SoldSheet.tsx` `sortBuyers` | soldSheet.test.tsx |

Coverage: 6 of 6 items changed; 5 of 6 have a jsdom test (item 2 live-again card is walk-only).
