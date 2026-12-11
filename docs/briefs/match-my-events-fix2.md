# Brief: My events: past date tiles, scroll to today, no Settings bar in the fixture
Brief-version: 2
Branch: claude/match-my-events
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continuation of PR #3036 (branch claude/match-my-events): push to the same branch, do not open another PR.
Size: 3 files, about 90 lines

## Goal
The live flag-on My events differs from its frozen mockup in two visible ways (walk of 2026-12-11, 390x844, shot-diff against the mockup frames): (1) a "Settings" bar (GraceBanner, .p3-grace-bar) sits above the page and pushes everything down 27px; the mockup has none. (2) The mockup's date strip is scrolled: three greyed past tiles (class "old": Fri Nov, Fri Nov, Fri Dec; bg rgb(247,244,241), colour rgb(107,95,87), same size and border as a normal tile) sit left of today's tile, the third one partly visible (x -49.4 to 54.4), and today's tile (Fri 11 Dec) starts at x=60. The live strip starts at today's tile at the left edge with no past tiles. Make the live screen match.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write it. This adds no field, state or option beyond a greyed past-date tile; end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Context
Exact specs: docs/design/match/my-events/usual.md (lines for button.old and the today tile; also rooms, gap, draftevent). Fixed fixture today is 2026-12-11.
1. Settings bar: GraceBanner shows when onboarding has things left for the signed-in test account. The mockup's organiser is fully set up. Fix ONLY in the fixture (eventsFixture.tsx): seed the onboarding status query (onboardingStatusKey(userId), see GraceBanner.tsx and ../onboarding/graceModel.ts for the shape that makes onboardingLeft() 0) with a complete status, so no bar renders. Do NOT hide GraceBanner in the real screen (it is a real notice).
2. Past tiles: in R4EventsMatch.tsx, nightsOf currently drops dates before c.today. Keep past, non-cancelled dates from next_dates too, marked old (Night gets old: boolean). Tile renders old ones with a class r4me-tile-old (bg #f7f4f1, colour #6b5f57, rest identical to r4me-tile, in r4EventsMatch.css). isSeries and every other count must still use ONLY dates >= today (so a one-off party with past dates stays a one-off; the chip counts do not change). After mount, scroll the .r4me-dates strip so today's tile (first non-old) sits 60px from the strip's left edge in the fixture (scrollLeft = tile.offsetLeft - 60, clamped at 0; with no past tiles scrollLeft stays 0 so today's tile sits at the page gutter as before). Use a ref and useLayoutEffect, no smooth scroll.
3. Fixture data: in eventsFixture.tsx add the three past dates 2026-11-13, 2026-11-20, 2026-12-04 at the front of the Bachata Fridays next_dates for cases usual, rooms, gap and draftevent (not "one" or home-empty). Past dates count in none of upcoming_count.

## What main lacks
- past greyed date tiles with scroll to today in My events -- grep: r4me-tile-old
- the My events fixture route (new on branch) -- grep: eventsFixture

## Files
- src/modules/organiser/p3/r4/R4EventsMatch.tsx (new on branch)
- src/modules/organiser/p3/r4/r4EventsMatch.css (new on branch)
- src/modules/organiser/p3/r4/__fixtures__/eventsFixture.tsx (new on branch)

## What to build
0. Do NOT write INVENTORY.md; read its rules only.
1. Read the three files, GraceBanner.tsx, graceModel.ts, docs/design/match/my-events/usual.md.
2. Make the three changes above. Existing tests in src/modules/organiser/p3/r4/__tests__ (matchMyEvents.flag.test.tsx, eventsFixture.flag.test.tsx) must stay green: update only if an assertion counted tiles; no new test file (file cap).
3. Run tsc and the r4 vitest folder.

## Do NOT touch
INVENTORY.md, R4Shell.tsx, r4Notices.tsx, GraceBanner.tsx, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push to claude/match-my-events; tests green (tsc, r4 vitest folder); flags NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
