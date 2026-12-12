# Brief: Start screens "no organiser page" and "Ask the team" match their mockup (flag organiserMatchStart)
Brief-version: 2
Branch: claude/match-start
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 5 files, about 130 lines
Design: frozen mockup (owner "build this" 2026-12-11); specs docs/design/match/start/nopage-locked-none.md and nopage-locked-locked.md on your brief branch. Build from the specs, not from a description.

## Goal
With the flag ON, StartScreen's `none` and `blocked` screens look exactly like the two spec frames at 390x844: no grey "Back to bachatacalendar.co.uk" bar, no bottom nav, no header, no "New event" h1; only the orange text back link "‹ My events", then the big title, the grey-free centred sentence and the two buttons on white. Flag OFF = today's screens exactly (same DOM, same CSS). Look only: no data, no save, no new state.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write or overwrite it. No field, state or option is added: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Context
1. src/modules/organiser/p3/new/StartGate.tsx already has MatchPickScreen (flag organiserMatchCreatePicker, `pick` only): back link, [data-mcp="on"] scope, R4PickerCtx. Reuse it for `none` and `blocked` (give it a testId prop; do not copy it). R4Shell hides the exit bar and bottom nav when `flags.organiserMatchCreatePicker && picker`, so the new branch must require BOTH flags (organiserMatchStart && organiserMatchCreatePicker). Do NOT edit R4Shell.tsx.
2. CSS in create.css: flag-scoped rules under [data-mcp="on"] only, for .p3-start-why, .p3-start-main, .p3-start-second, values exactly from the specs (main 52px high, 15px/700; second 48px, 15px/600, 1px border rgb(232,226,220), radius 14px; why 17px/22.95px). Change no existing rule.
3. Fixture: in eventsFixture.tsx add cases 'nopage-locked-none' and 'nopage-locked-locked' to EVENTS_FIXTURE_CASES. They render the real StartScreen (gate `{s:'none'}`, and `{s:'blocked', page}` with name "Latin Nights London" and lifecycle_status 'paused') inside the same R4Shell, at the real create route path (the one CreateFlow is routed at, which the shell treats as a pushed screen, so no page header). The route and flag organiserMatchFixtures already exist: do not edit P3Routes.tsx.
4. Keep every data-testid and both links' targets (find, make, team WhatsApp link, organiser page).
5. Tests, in eventsFixture.flag.test.tsx (its loop over EVENTS_FIXTURE_CASES expects `r4-events` and a TEXT row for every case: extend it for the two new cases): flag OFF = old header "New event" still there; flag ON = no "New event" h1, "My events" link present, title and both buttons with their hrefs, no r4-back, no bottom nav. Run the new tests against the unchanged code first: they must fail there.

## What main lacks
- flag organiserMatchStart (VITE_ENABLE_ORGANISER_MATCH_START, default false) -- grep: organiserMatchStart
- fixture cases for the two start screens -- grep: nopage-locked-none

## Files
- src/lib/featureFlags.ts (add the flag next to organiserMatchCreatePicker)
- src/modules/organiser/p3/new/StartGate.tsx
- src/modules/organiser/p3/new/create.css
- src/modules/organiser/p3/r4/__fixtures__/eventsFixture.tsx
- src/modules/organiser/p3/r4/__tests__/eventsFixture.flag.test.tsx

## Do NOT touch
INVENTORY.md, R4Shell.tsx, P3Routes.tsx, CreateFlow.tsx, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:) filled; tests green; every CI job step that applies has been run and the per-job table is in the PR body; flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
