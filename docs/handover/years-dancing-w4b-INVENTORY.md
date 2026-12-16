# years-dancing W4b INVENTORY (dancer-app public page printers)

| # | Printer | file:line | Today (OFF) | Flag ON | GAP |
|---|---|---|---|---|---|
| 1 | page model `facts.dancing` | src/modules/dancer-app/public-page/model.ts:363 | `${years} year(s)`, prints "0 years" | `yearsDancingTextFromYears(view.yearsDancing)` | prints 0; junk/pre-1950 not hidden |
| 2 | M1 row "Dancing" | src/modules/dancer-app/public-page/DancerPageM1.tsx:138 | `{exp.years} year(s)` + ` · since Y` | text from model.facts.dancing + same since suffix | own plural rule |
| 3 | M1 `since` | DancerPageM1.tsx:77 | now - exp.years | unchanged | n/a |
| 4 | `experience` object | model.ts:359 | numeric years + level | unchanged (brief) | n/a |
| 5 | partner years line | model.ts:272 | partnerYearsLine | untouched (different fact) | n/a |

GAPs: 2 printers use their own wording (#1, #2). Other readers of facts.dancing: grep in dancer-app (teal page) follows the model.
Out of scope (not dancer-app): person-page/restore/DancerCards.tsx:117,125, pages/Dancers.tsx:78, app/lib/peopleListRows.ts:21, dancerPublicProfile.ts.

Coverage: 2 of 2 in-scope printers covered (2/2); 4 other lines pinned unchanged.
