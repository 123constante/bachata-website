# Handover: organiser lower 6/6 (round-3 nits), PR #3041

Branch `claude/organiser-lower-ticket-wall`. Look-only, no PR opened.

## Done
1. `PastHighlights.tsx`: no-flyer stub now `{ ...NO_FLYER_STYLE, filter: 'saturate(.6) brightness(.85)' }`. Test in `PastStubs.matrix.test.tsx` (flyer and no-flyer).
2. `OrganiserProfile.tsx` past list: no year filter when there are no dated rows (`!pastByYear.length`). Test: 8 undated past events, See all lists 8 rows (fails on the unfixed code).
3. 24-hour time: the brief's cited lines (`NightsCard.matrix.test.tsx:221-231`) do not exist (file is 86 lines). The real check is `OrganiserProfile.ticketWall.test.tsx` "time is 24 hour": it already feeds the data-layer value `YYYY-MM-DDTHH:mm:ss` and asserts `Saturday · 20:00` plus early-morning `09:30`. No change needed.
4. `seriesCityLabel` and its test lines deleted (grep: no other importer).

## TAP TABLE
| button | destination | prototype/OLD |
|---|---|---|
| See all events (undated-only past) | opens full list, every row | OLD: empty list |
| Past stub | /event/:id | unchanged |

## Verified
- `vitest run src/pages src/modules/profile`: 73 files, 1475 tests green. `check:mojibake` clean. tsc: 0 errors in touched files.

## Not verified
- No 390x844 browser walk, no prod data survey (look-only nits). Full `pre-ship` not run.
