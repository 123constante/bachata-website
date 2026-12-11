# Brief: My events: move the whole screen down 10px to match its mockup
Brief-version: 2
Branch: claude/match-my-events
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continuation of PR #3036 (branch claude/match-my-events): push to the same branch, do not open another PR.
Size: 1 file, about 3 lines

## Goal
Walk 2026-12-11 at 390x844 (preview of branch head d5cf900dd, shot-diff vs mockup, all five cases usual, rooms, gap, one, draftevent): after hiding the Settings bar, every element (title, chips, tiles, rows) sits exactly 10 CSS px higher than the frozen mockup and nothing else differs. Mockup: the title "My events" box is at y=12 (docs/design/match/my-events/usual.md line "strong My events @ 16,12,358,31"). Live title is at y=2. Move the whole content down 10px.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write it. This changes one flag-gated spacing value and adds no field, state or option; end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Context
src/modules/organiser/p3/r4/r4EventsMatch.css line 2: `.r4me { ... padding: 12px 0 20px; margin: -24px 0 -24px; ... }`. The negative top margin cancels the shell's top padding. Change only the top margin from -24px to -14px (margin: -14px 0 -24px) so the title lands at y=12. Check R4Shell.tsx/r4.css (read only) that no other value is involved, e.g. if the title is not at 12 after this change, adjust only this rule. The bottom of the page (Past parties row at its mockup y, nav bar) must not move relative to the mockup: after the 10px shift the last content row must still sit at the mockup position (usual: "Past parties" b @ 16,639.6).

## What main lacks
- My events content 10px lower (title at y=12) -- grep: margin: -14px 0 -24px

## Files
- src/modules/organiser/p3/r4/r4EventsMatch.css (new on branch)

## What to build
0. Do NOT write INVENTORY.md; read its rules only.
1. Read r4EventsMatch.css lines 1 to 6 and the usual.md spec lines 1 to 10.
2. Change the one margin value. Run tsc and the r4 vitest folder.

## Do NOT touch
INVENTORY.md, R4Shell.tsx, r4.css, GraceBanner.tsx, r4Notices.tsx, p3.css, calendar/*, EventCalendar.tsx, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push to claude/match-my-events; tests green; flags NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
