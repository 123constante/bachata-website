# Brief: Home match, bottom nav labels use the wrong font (render thin)
Brief-version: 2
Branch: claude/match-home
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continuation of PR #3035 (branch claude/match-home): push to the same branch, do not open another PR.
Size: 1 file, about 2 lines

## Goal
Opus side-by-side at head 10af94f7e: layout and colour of the Home bottom nav now match, but the labels (Home, Events, Tickets, You) render about 30% thinner and 12% narrower than the mockup (ink 335 vs 474 px for "Home"). Cause: the nav does not set a font-family, so it takes --font-ui from r4.css; the Home screen body sets "Inter Variable", system-ui, sans-serif. Spec: plans/specs/night-timeline/tonight.json nav buttons (12px / 600 / line-height 16.2px).

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write it. This adds no field, state or option: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Diffs found (live vs mockup)
1. In r4.css the rule `.r4-tabs-mh .r4-tab { line-height: 16.2px; }` becomes `.r4-tabs-mh .r4-tab { line-height: 16.2px; font-family: "Inter Variable", system-ui, sans-serif; letter-spacing: normal; }`. Nothing else changes; the class is only on the nav when organiserMatchHome is on, so no other screen is affected.

## What main lacks
- extends: the Home match nav tokens -- grep: r4-tabs-mh

## Files
- src/modules/organiser/p3/r4/r4.css (new on branch claude/match-home)

## What to build
0. Write INVENTORY.md first (admin + Website + public, file:line); report the coverage count at the end. Existing INVENTORY.md at repo root already covers this screen: read it.
1. Make the one change above.
2. Run tsc and the r4 vitest folder; both stay green.
3. Flag organiserMatchHome stays OFF everywhere.

## Do NOT touch
INVENTORY.md, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push to claude/match-home; tests green (tsc, r4 vitest folder); flags NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
