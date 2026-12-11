# Brief: My events: date strip scrolled 2px less to match its mockup
Brief-version: 2
Branch: claude/match-my-events
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continuation of PR #3036 (branch claude/match-my-events): push to the same branch, do not open another PR.
Size: 1 file, about 2 lines

## Goal
Walk 2026-12-11 at 390x844 (preview of branch head d1643fdda, shot-diff vs mockup): on the "Or one event" date strip every tile sits 2 CSS px further left than the frozen mockup (11 Dec tile border at x=62 in the mockup, x=60 live; the partial past tile on the left is 36px wide in the mockup, 34px live). Tile widths and gaps are already identical. Cause is the scroll offset only.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write it. This changes one flag-gated scroll constant and adds no field, state or option; end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Context
src/modules/organiser/p3/r4/R4EventsMatch.tsx around line 75: `el.scrollLeft = Math.max(0, t.offsetLeft - 60)`. Change 60 to 58 (and the comment above it to say 62... "starts 62px in") so today's tile starts 62px in. Do nothing else.

## What main lacks
- date strip scrolled so today's tile starts 62px in -- grep: t.offsetLeft - 58

## Files
- src/modules/organiser/p3/r4/R4EventsMatch.tsx (new on branch)

## What to build
0. Do NOT write INVENTORY.md; read its rules only.
1. Read R4EventsMatch.tsx lines 68 to 80.
2. Change the one constant and its comment. Run tsc and the r4 vitest folder.

## Do NOT touch
INVENTORY.md, R4Shell.tsx, r4.css, r4EventsMatch.css, GraceBanner.tsx, p3.css, calendar/*, EventCalendar.tsx, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push to claude/match-my-events; tests green; flags NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
