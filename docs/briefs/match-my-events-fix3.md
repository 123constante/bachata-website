# Brief: My events: hide the Settings link bar so the screen matches its mockup
Brief-version: 2
Branch: claude/match-my-events
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continuation of PR #3036 (branch claude/match-my-events): push to the same branch, do not open another PR.
Size: 2 files, about 25 lines

## Goal
Walk 2026-12-11 at 390x844: after the past-tile fix the ONLY visible difference between flag-on My events and its frozen mockup (cases usual, rooms, gap, one, draftevent) is a "Settings" link bar (.p3-grace-bar from GraceBanner, rendered by HomeNotices in R4EventsMatch) above the title. It pushes everything down 27px. The frozen mockup has no such bar (the flag-on Home screen already has none). Hide the bar on the flag-on My events screen.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write it. This removes one link from one flag-gated screen and adds no field, state or option; end the PR body with "0 new fields, 0 new states, 0 GAP" and name the removed Settings link (the grace card "things left" still shows when something is left to do).

## Context
Fix in CSS only: in src/modules/organiser/p3/r4/r4EventsMatch.css add `.r4me .p3-grace-bar { display: none; }` (check HomeNotices sits inside the .r4me root in R4EventsMatch.tsx; if not, scope the rule to the element that wraps it). The bar's p3.css rule sets margin-bottom -6px: display none removes it entirely. Do NOT change GraceBanner.tsx, r4Notices.tsx or the flag-off screens. Add one assertion to src/modules/organiser/p3/r4/__tests__/matchMyEvents.flag.test.tsx only if a simple one fits (the CSS file contains the rule); otherwise skip.

## What main lacks
- hide of the Settings bar on the flag-on My events -- grep: p3-grace-bar { display: none

## Files
- src/modules/organiser/p3/r4/r4EventsMatch.css (new on branch)
- src/modules/organiser/p3/r4/__tests__/matchMyEvents.flag.test.tsx (new on branch)

## What to build
0. Do NOT write INVENTORY.md; read its rules only.
1. Read r4EventsMatch.css and R4EventsMatch.tsx around HomeNotices.
2. Add the rule. Run tsc and the r4 vitest folder.

## Do NOT touch
INVENTORY.md, GraceBanner.tsx, r4Notices.tsx, p3.css, R4Shell.tsx, calendar/*, EventCalendar.tsx, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push to claude/match-my-events; tests green; flags NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
