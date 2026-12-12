# Brief: Finished pop-up fix 2 (review r1 FAIL: wrong route param and small items)
Brief-version: 2
Branch: claude/match-finished-popup
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continuation of branch claude/match-finished-popup (PR #3038 open): push to the same branch, no new PR.
Size: 4 files, about 60 lines

## Goal
Independent review docs/review/3038-r1.md (branch claude/review-3038-r1) found: on a REAL archived event the pop-up background is plain My events, because FinishedPopup.tsx reads `useParams().id` but every real event route uses `:seriesId` (src/modules/organiser/p3/P3Routes.tsx lines about 118-128); only the fixture route uses `:id`. Fix it so the real route shows the same background as the fixture, and fix the small items. Flag organiserMatchFinishedPopup only; flag off unchanged.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write it. No field, state or option is added: end the PR body update with the coverage count "0 new fields, 0 new states, 0 GAP".

## Context
1. FinishedPopup.tsx: read the series id from `seriesId` (keep the fixture working: the fixture route may be renamed to `:seriesId` in eventsFixture.tsx so both use the same param). Add a vitest that renders the real route shape (a route with path containing `:seriesId`) and proves the Fridays chip is aria-pressed and the Finished pill shows.
2. R4EventsMatch.tsx about line 107: the new weekday() fallback must apply ONLY to the ended chip passed by the popup prop, so every other series behaves exactly as on main.
3. Page behind the sheet (data-testid p3-finished-behind): it is aria-hidden but Tab can reach it; add the `inert` attribute (React 19 boolean or `inert=""` as the repo's React version needs; check package.json) so keyboard focus cannot land behind the sheet.
4. "See your events" link: it must replace history like Close and OK (use a button or Link with `replace`), so Back never reopens the pop-up. Keep the same look (spec box unchanged) and data-testid p3-finished-see.
5. Keep `outline: none` on Close (the frozen mockup has no ring); do not change anything else visible. The 390x844 look must stay identical (shot-diff was 2.52%, text anti-aliasing only).

## What main lacks
- extends: series id read from seriesId in the pop-up -- grep: seriesId
- extends: inert behind the sheet -- grep: inert

## Files
- src/modules/organiser/p3/screens/FinishedPopup.tsx (new on branch)
- src/modules/organiser/p3/r4/R4EventsMatch.tsx
- src/modules/organiser/p3/r4/__fixtures__/eventsFixture.tsx
- src/modules/organiser/p3/r4/__tests__/eventsFixture.flag.test.tsx (add the real-route test and a test that See your events replaces history)

## Do NOT touch
INVENTORY.md, R4Shell.tsx, Sheet.tsx, P3Routes.tsx, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push to claude/match-finished-popup; PR body "TO FILL" lines filled: "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies run; flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
