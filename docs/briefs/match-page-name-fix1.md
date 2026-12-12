# Brief: "Name your page" input: placeholder 1px lower to match its mockup
Brief-version: 2
Branch: claude/match-page-name
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continuation of PR #3045 (branch claude/match-page-name): push to the same branch, do not open another PR.
Size: 1 file, about 1 line

## Goal
Walk 2026-12-12 at 390x844 (preview of branch head b035d3c02, shot-diff vs mockup): the "Page name" placeholder sits 1 CSS px higher than the frozen mockup. Injecting `line-height: normal` on that input on the preview fixed it (difference 0.281% to 0.18%).

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write it. No field, state or option is added; end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Context
src/modules/organiser/p3/onboarding/onboarding.css: the rule added by PR #3045 for `.p3-ob[data-rm="on"][data-screen="name-page"] .p3-ob-inp`. Add `line-height: normal;` to that one rule. Do nothing else.

## What main lacks
- input line height on the name page -- grep: name-page

## Files
- src/modules/organiser/p3/onboarding/onboarding.css

## Do NOT touch
INVENTORY.md, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push to claude/match-page-name; tests green; flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
