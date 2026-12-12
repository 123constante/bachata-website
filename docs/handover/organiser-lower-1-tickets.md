# Handover: organiser lower 1/3 (ticket card)

Branch `claude/organiser-lower-ticket-wall`. Slice 1 DONE: `NightsCard.tsx` is the ticket; helpers in `nightsCardModel.ts`
(`ticketDateParts`, `ticketVenue`, `seriesTicketVenue`, `ticketWeekdayLine`); tests in `src/modules/profile/__tests__/`
(`nightsCardModel.test.ts`, `NightsCard.matrix.test.tsx`). Design docs copied from `brief/organiser-lower-ticket-wall`.

## Slice 3 must wire (OrganiserProfile.tsx untouched here)
- pass `isSoonest` (first ticket only), `time` (singles), `dateCount` (series), venue via `ticketVenue`/`seriesTicketVenue` into `metaLine` (no city, no time in it)
- until then: series shows "See all N dates", venue line still "Venue, City &middot; time" from `cardMetaLine`
- spacing: card owns none for singles (page `gap-2`); series stack adds 9px bottom margin

## Deviations from brief text (spec wins)
- flyer 58px wide (spec), not 56; min height 92 (mockup CSS), content gives 100/108
- chip filled whenever `chipSoon` (spec-big shows "in 6 days" filled on a non-first ticket)

## TAP TABLE
| button | destination | prototype/OLD |
|---|---|---|
| single ticket | `/event/:id` (href prop, same as before) | prototype-equivalent |
| series ticket | `onClick` prop -> existing dates sheet | prototype-equivalent (wired in slice 3) |

## Not verified
No 390x844/360/430 browser walk; no INVENTORY.md; no screenshot diff vs mockup; no real-data survey (Supabase not queried).
