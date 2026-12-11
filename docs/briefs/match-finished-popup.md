# Brief: Finished event pop-up matches its mockup (flag organiserMatchFinishedPopup)
Brief-version: 2
Branch: claude/match-finished-popup
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, about 250 lines

## Goal
With the flag ON, opening an archived (finished, off the calendar) event shows the My events screen dimmed behind a bottom pop-up, exactly like the frozen mockup frame offcal at 390x844. Flag OFF = today's screen exactly (the "This event has finished" card, same DOM).

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write or overwrite it. This work adds no field, state or option: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Context
Spec to build from (exact sizes, colours, text): docs/design/match/finished-popup/offcal.md, and the frame image plans/specs/night-timeline/offcal.png if present in the repo docs. Shape: My events (flag-on look, R4EventsMatch, already live) dimmed by a grey scrim; a bottom sheet with title "This event has finished", an orange "Close" at top right, the text "This event has finished and is no longer on the calendar. Ask the Bachata Calendar team if it should come back.", a full-width dark "See your events" button (goes to P3_PATHS.events) and a full-width outlined "OK" button. Close and OK both leave the pop-up and show My events (navigate to P3_PATHS.events, replace).
Live today: src/modules/organiser/p3/screens/EventPage.tsx WorkspaceGate, branch lifecycle_status === 'archived' (StateCard "This event has finished", testId p3-event-archived, status tag, STATUS_COPY.archivedWhy, link "See your events"). Reuse the existing shared sheet src/modules/organiser/p3/screens/Sheet.tsx (see r4/DeleteDraftSheet.tsx for how its title, Close and body are used and styled with px CSSProperties). Find which routes reach WorkspaceGate inside R4Shell (r4/R4Night.tsx, R4EditNight.tsx, R4Raffle.tsx) and make flag-on show the dimmed My events behind: render the real <R4Events /> (r4/R4Events.tsx) under the sheet. Keep the real status behaviour: the pop-up only for archived. No grey Back bar, as the mockup frame has none (My events flag-on already hides it via R4Shell).
Fixture: add case "offcal" to src/modules/organiser/p3/r4/__fixtures__/eventsFixture.tsx: the same data as case usual but series fx-bf "Bachata Fridays" has lifecycle 'archived'? NO: the frame shows the series "Bachata Fridays" with a grey "Finished" pill, one tile "Sat 19 Dec Christmas Social" under "Next party", and "Past parties". Read the spec, seed whatever makes the flag-on My events show exactly that (series lifecycle 'archived' or 'ended' as r4EventsModel and R4EventsMatch need), then render the popup over it exactly as the real archived route does. Needs flags organiserLookEvents, organiserMatchMyEvents, organiserMatchFixtures and organiserMatchFinishedPopup on.

## What main lacks
- flag organiserMatchFinishedPopup (new, VITE_ENABLE_ORGANISER_MATCH_FINISHED_POPUP, in src/lib/featureFlags.ts, default false) -- grep: organiserMatchFinishedPopup
- the pop-up component -- grep: FinishedPopup
- fixture case offcal -- grep: offcal

## Files
- src/lib/featureFlags.ts (add the flag next to organiserMatchMyEvents)
- src/modules/organiser/p3/screens/FinishedPopup.tsx (new: the flag-ON body; px styles copied from the spec; reuse Sheet)
- src/modules/organiser/p3/screens/EventPage.tsx (archived branch only: flag ON render FinishedPopup)
- src/modules/organiser/p3/r4/__fixtures__/eventsFixture.tsx (add case offcal)
- src/modules/organiser/p3/r4/__tests__/eventsFixture.flag.test.tsx (extend: case offcal text; flag off archived = old card with p3-event-archived; flag on = title, Close, See your events link to P3_PATHS.events, OK navigates to My events)

## What to build
1. Read the spec, EventPage.tsx, Sheet.tsx, DeleteDraftSheet.tsx, R4Events.tsx, R4EventsMatch.tsx, eventsFixture.tsx and its test.
2. Add the flag and FinishedPopup. Tap targets 44px+, explicit px sizes (phone html font-size trap), font stack "Inter Variable".
3. Flag OFF path untouched. Keep testId p3-event-archived on the old card.
4. Measure the flag-on fixture at 390x844 against each box in the spec; fix every pixel difference including the scrim colour and the dimmed background.

## Do NOT touch
INVENTORY.md, R4EventsMatch.tsx, r4EventsMatch.css, R4Shell.tsx, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies run and the per-job table in the PR body; flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
