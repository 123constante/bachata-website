# Handover: organiser lower 3/3, wiring (look-only, no switch)

Branch `claude/organiser-lower-ticket-wall`, rebased on main (28075df) over slices 1-2.

## Done
- `OrganiserProfile.tsx`: "Next events" heading (27px centred, per spec), month dividers (London wall-clock key), 4 tickets then "Show more events"/"Show fewer" (counts TICKETS, hidden at 4 or fewer), cap line "Showing the next 20 events", first ticket `isSoonest`, venue only (no city), time on singles, "N dates" on series.
- Empty shapes (none / past-only): dashed empty ticket under "Next events", "No dates announced.", gold "Browse events" button; create-event slot kept under it. Old per-year accordion and PAST_* constants deleted; `PastFullList` wired; year chips scroll to the first month header of that year; heading "Past events" ("Recently hosted" when past-only).
- `SeriesDatesSheet.tsx` restyled to spec-big-sheet (poster, N DATES, name, venue, rows weekday/date + chip + "View event"), scrolls inside, close returns to page.
- Tests: new `OrganiserProfile.lowerSection.test.tsx`; old wording/city/3-visible assertions updated in existing matrix tests.

## Differences from old behaviour (spec wins)
- Heading count ("N dates") and series tag ("next 20 dates") are no longer shown (not in any spec case). Series-across-cities label unused (decision 15).
- Top stats strip still says "Nights hosted" (hero area, outside this section, not in spec); the section itself says "events hosted" once.
- Remaining old words: only `Nights hosted` stat label and code comments.

## TAP TABLE
| button | destination | prototype/OLD |
|---|---|---|
| single ticket | /event/:id | prototype |
| series ticket | dates sheet | prototype |
| sheet row "View event" | /event/:id?occurrenceId | prototype |
| sheet close | back to page | prototype |
| Show more events / Show fewer | toggles | prototype |
| past stub / full-list row | /event/:id | prototype |
| year chip | full list at that year | prototype |
| See all events / Hide the full list | toggles | prototype |
| Browse events | /parties | prototype-equivalent |

## Verified
- vitest src/pages src/modules/profile src/modules/organiser/edit-in-place green; tsc -p tsconfig.app.json: 0 errors in touched files; check:mojibake clean.

## Not verified
No 390x844/360/430 browser walk, no screenshot diff, no INVENTORY.md, no real-data SELECT survey, no /code-review, no pre-ship/CI run, no preview URL. No PR opened (gh pr create not run; plain git only), so no PR body / Phone QA labels.
