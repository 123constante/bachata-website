# Handover: organiser lower 2/3, past stubs + month-grouped full list

Branch `claude/organiser-lower-ticket-wall`, on top of slice 1 (f637804). Look-only, no switch.

## Done
- `PastHighlights.tsx` rewritten: "N events hosted" once (big gold), 6 two-column torn stubs (flyer or initials, weekday, date, venue wrapping, no name), year chips + "See all events" / "Hide the full list" in one row. 0 past renders nothing.
- `PastFullList.tsx` (new): month groups newest first, header id `past-YYYY-MM`, rows weekday/date/name/venue.
- `nightsCardModel.ts`: `groupPastByMonth` (string keys, never new Date), `shortDateLabel`; `yearChips` label is now the year alone.
- `OrganiserProfile.tsx`: only the PastHighlights call-site props changed so it type-checks (thisYear dropped; weekday/dateLabel/venue added). Full wiring is slice 3.
- Tests: `PastStubs.matrix.test.tsx` (0,1,5,6,7,92,200; two years; midnight month boundary; no flyer; long venue; no venue; 1-event year chip). Old PastHighlights tests removed from `nightsCards.matrix.test.tsx`.

## Left for slice 3 (wiring)
- Render `PastFullList` when `pastListOpen`, replacing the per-year accordion (the old `<details>` block still renders under the new strip until then).
- Year chip handler: scroll to `past-<year>-12`..first month of that year (first header whose id starts `past-<year>`), pass `activeYear`.
- Heading text still "Past nights" / "Recently hosted": change to "Past events" there.
- Top stats strip still says "nights hosted" (organiserStats): "events hosted ONCE" needs that decided in slice 3.

## TAP TABLE
| Button | Destination | Prototype/OLD |
|---|---|---|
| Past stub | /event/:id (+occurrenceId) | prototype |
| Year chip | opens full list at that year | OLD until slice 3 (old accordion handler) |
| See all events / Hide the full list | toggles list | prototype |
| Full list row | /event/:id | prototype |

Year chip row is OLD until slice 3 wires it: keep building.

## Verified / Not verified
- Verified: vitest src/modules/profile 386 passed; tsc --noEmit 0 errors; check:mojibake clean.
- Not verified: 390x844 browser walk, screenshot diff vs spec, real-data shape survey (SELECT), preview URL, pre-ship/CI jobs, /code-review. No PR opened (gh api forbidden in this run).
