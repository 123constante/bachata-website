# Brief: Organiser My events matches its mockup (flag organiserMatchMyEvents)
Brief-version: 2
Branch: claude/match-my-events
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, about 380 lines

## Goal
With the flag ON, the organiser Events tab (/account/p3/events, flag organiserLookEvents already live) looks exactly like the frozen mockup frames at 390x844 for these cases: usual, rooms, gap, one, draftevent, home-empty (specs below). Flag OFF = today's screen exactly (same DOM, same CSS).

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write or overwrite it. This work adds no field, state or option: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Context
Specs to build from (exact sizes, colours, text; build from them, not from a description): docs/design/match/my-events/<case>.md. Common shape, top to bottom: title "My events" (centred, bold), NO grey "Back to bachatacalendar.co.uk" bar; a row of series chips (Fridays | Sundays; the chosen chip has a dark 2px border, others a pale border); the chosen series name (bold) with a pill "Live" (green) or "Draft" (draft case: also a "Put it live" button instead of Share); a full-width outlined "Share" button; a full-width orange "Edit every Friday" button (weekday of the series); heading "Or one event" and a horizontal row of date tiles (weekday, big day number, month) that scrolls sideways, past dates greyed at the left edge; heading "Next party" with one-off events as the same tile plus the event name under the month; a "Past parties" row with a chevron and a bottom rule; bottom tabs. Case one = a single one-off event: no chips, name + Live pill, Share, one tile "Sat 19 Dec", Past parties. Case home-empty: see its spec.
Live today: src/modules/organiser/p3/r4/R4EventsV2.tsx (card "N nights coming up", sections This week / Later / Past nights), r4EventsModel.ts (r4EventsOf rows: draft, next date, series id, lifecycle), EventChoice.tsx, DeleteDraftSheet.tsx. The data you need (events, next dates per series, past count, lifecycle, share link via shareLinks.ts) already exists there and in useP3Home next_dates (see R4HomeV2.tsx for how next_dates and links are read). Do not invent data; where something is not available show what the live screen shows.
Grouping rule: a series with 2+ dates is a weekly/regular series (chip, "Edit every <weekday>"); a one-off event goes under "Next party" (or case one when it is the only event). Chip label = weekday plural of the series' dates ("Fridays"). If the data has a shape this rule cannot place (monthly, festival, no dates), fall back to a plain tile row and name it in the PR body.

## What main lacks
- flag organiserMatchMyEvents (new, VITE_ENABLE_ORGANISER_MATCH_MY_EVENTS, in src/lib/featureFlags.ts, default false) -- grep: organiserMatchMyEvents
- the chip / date-tile / party layout above -- grep: r4me-

## Files
- src/lib/featureFlags.ts (add the flag next to organiserMatchCreatePicker)
- src/modules/organiser/p3/r4/R4EventsMatch.tsx (new: the flag-ON body, class names prefixed r4me-; reuse r4EventsOf, shareText and the delete-draft sheet)
- src/modules/organiser/p3/r4/r4EventsMatch.css (new: all r4me- rules, values copied from the specs, font stack "Inter Variable")
- src/modules/organiser/p3/r4/R4Events.tsx (one branch only: flag ON, render R4EventsMatch instead of R4EventsV2)
- src/modules/organiser/p3/r4/R4Shell.tsx (flag ON and Events path: do not draw the r4-exit bar; use the R4PickerCtx pattern already in this file; touch only that branch)
- src/modules/organiser/p3/r4/__tests__/matchMyEvents.flag.test.tsx (new: flag off = old DOM; flag on = chips for two series, "Edit every Friday", date tiles, "Next party", draft shows "Put it live" and "Draft", Share calls shareText)

## What to build
1. Read the six specs, R4EventsV2.tsx, r4EventsModel.ts, R4Shell.tsx (picker pattern) and an earlier match flag test (src/modules/organiser/p3/new/__tests__ matchCreatePicker.flag.test.tsx) for the flag/test pattern.
2. Add the flag and build R4EventsMatch. Tap targets 44px+, explicit px sizes (phone html font-size trap).
3. Keep every data-testid the old screen has where the element still exists; keep loading, error, empty and drafts-delete behaviour.
4. Measure the flag-on preview at 390x844 against each spec's boxes; fix every pixel difference. The tile row scrolls sideways: compare the unscrolled position.

## Do NOT touch
INVENTORY.md, EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies run and the per-job table in the PR body; flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
