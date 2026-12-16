# years-dancing W4d INVENTORY (public printers outside dancer-app)

| # | Printer | file:line | OFF (today) | Flag ON | GAP |
|---|---|---|---|---|---|
| 1 | Person-page restore "Years dancing" row | src/modules/person-page/restore/DancerCards.tsx:119 | `String(page.experience.years)` (bare number, "0") | `yearsDancingTextFromYears(years)` | FIXED W4d |
| 2 | Public dancers list | src/pages/Dancers.tsx:29,66,78 | only passes `dance_started_year` through; never printed | n/a | none (pass-through) |
| 3 | People-list rows helper | app/lib/peopleListRows.ts:21 | selects the column, rows are `{name, href}` only | n/a | none (pass-through) |
| 4 | Profile mapper `yearsDancing` | src/modules/profile/dancerPublicProfile.ts:229 | `String(now - start)` | same | not a wording: a raw number string; every printer formats it (facts/index.ts:79, world model, hub, grid, DancerCards via the page model). Not flag-gated, must stay as is or OFF changes |
| 5 | Other view-model readers | facts/index.ts:79, DancerProfileGrid.tsx:24 | old text | lib text | done in earlier waves |

Coverage: 1 of 1 unmigrated printer fixed; 2 pass-throughs and 1 raw-string mapper confirmed not wording (3 pinned by tests). 0 GAPs left.
