# Brief: Finished pop-up fix 3 (review r2 FAIL: real archived series is not in Home rows)
Brief-version: 2
Branch: claude/match-finished-popup
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continuation of branch claude/match-finished-popup (PR #3038 open): push to the same branch, no new PR.
Size: 4 files, about 80 lines
Design: frozen mockup, spec docs/design/match/finished-popup/offcal.md (owner "build this" 2026-12-11); the look must not change.

## Goal
Independent review docs/review/3038-r2.md (branch claude/review-3038-r1) found: the pop-up only opens for an ARCHIVED series (EventPage.tsx about line 416, `ws.data.series.lifecycle_status === 'archived'`), but R4EventsMatch looks the ended series up in the Home rows (organiser_home_v1), and Home leaves archived series out (prod: 666 archived series, none returned). So on every real finished event the page behind the pop-up is still plain My events (no Fridays chip, no Finished pill). The fixture hides this because it makes the series `'ended'`, which Home does return. Fix it on the FRONT END ONLY (no admin change, no stored data): build the ended chip from the series the event page has already loaded (the `useEventWorkspace(seriesId)` data that EventPage uses; it is cached, so no new request). Flag organiserMatchFinishedPopup only; flag off unchanged.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write it. No field, state or option is added: end the PR body update with the coverage count "0 new fields, 0 new states, 0 GAP".

## Context
1. FinishedPopup.tsx: read the loaded workspace series (id, name, lifecycle, any dates it carries) with the same hook EventPage uses, and pass it to R4EventsMatch as the ended chip source (replace the `showEndedChip` id string by a small object prop, or add one). R4EventsMatch must use that object ONLY for the ended chip: add it as an extra row to the series list when its id is not already in the Home rows, so every other series, tile and count behaves exactly as on main. If the series IS in Home rows (ended, as in the fixture), keep today's behaviour.
2. The chip shows the series name and the "Finished" pill only (as now: no Share, Edit-all or dates). If the workspace series has no dates, weekday label falls back as it does now (hide it, never show "undefined").
3. Tests: the new test must use an ARCHIVED series that Home does NOT return, rendered through the real route shape (path with `:seriesId`) and EventPage/workspace data, and prove the Fridays chip is aria-pressed and the Finished pill shows. Run it against the unfixed code first: it must fail there. Keep the existing fixture test passing.
4. Fixture: change the offcal fixture so it matches reality: the Fridays series is archived and NOT in the Home rows; the workspace read for it comes from a seeded query cache entry (useEventWorkspace key). The 390x844 look must stay identical (shot-diff was 2.52%, text anti-aliasing only).
5. Do not change anything else visible. `outline: none` on Close stays, `inert` and `replace` navigation stay.

## What main lacks
- the ended chip built from the loaded workspace series, not Home rows -- grep: endedSeriesSource
- extends: test with an archived series that Home does not return -- grep: archived

## Files
- src/modules/organiser/p3/screens/FinishedPopup.tsx (new on branch)
- src/modules/organiser/p3/r4/R4EventsMatch.tsx
- src/modules/organiser/p3/r4/__fixtures__/eventsFixture.tsx
- src/modules/organiser/p3/r4/__tests__/eventsFixture.flag.test.tsx

## Do NOT touch
INVENTORY.md, R4Shell.tsx, Sheet.tsx, EventPage.tsx, P3Routes.tsx, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push to claude/match-finished-popup; PR body "TO FILL" lines filled: "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies run; flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
