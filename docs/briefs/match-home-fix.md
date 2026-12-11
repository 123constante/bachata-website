# Brief: Organiser Home match, fix the pixel differences found on the flag-on preview
Brief-version: 2
Branch: claude/match-home
Lane: normal, Sonnet. Repo 123constante/bachata-website. This is a continuation of PR #3035 (branch claude/match-home): push to the same branch, do not open another PR.
Size: 2 files, about 20 lines

## Goal
With flag organiserMatchHome ON (and organiserHomeV2 ON), /account/p3 Home at 390x844 matches the frozen mockup frames (docs/design/match/home/<case>.md). Flag OFF = today's screen exactly.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write it. This adds no field, state or option: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Context
Second walk of the flag-on preview (head c50f867e7) at 390x844: header is gone, lists are one box, dates are short. ONE offset remains: the whole body sits about 12 CSS px too high. Live title "Home" text centre y=15, card top border y=46; mockup tonight frame title centre y=27, card top border y=58 (docs/design/match/home/tonight.md). Add the missing 12px of top space on the flag-on Home (padding-top of the r4mh page wrapper, or the shell body when the header is hidden) so every block lines up with the spec offsets. Check the other eight cases too (same top offset). Do not change anything else.

## What main lacks
- the Home header hidden when the flag is on -- grep: organiserMatchHome
- one divided box per list on the flag-on Home -- grep: r4mh-

## Files
- src/modules/organiser/p3/r4/r4HomeMatch.css

## What to build
1. Read the specs for tonight, after, salesoff, draftnight, draftphoto, sthalf, stcheck, stmore, stpay, and the current files.
2. Fix every difference above, then compare every box in each spec (x, y, w, h, font size, weight, colour, radius, border) with the live DOM at 390x844 using your own browser; fix px differences. Content below the first 844px: scroll and compare to the same offsets in the spec.
3. Fill the PR body (PR #3035, TO FILL lines) with the two sections: "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:), ending with "0 new fields, 0 new states, 0 GAP".

## Do NOT touch
INVENTORY.md, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push to claude/match-home; tests green (tsc, r4 vitest folder); flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
