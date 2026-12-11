# Brief: Organiser Home match, fix the pixel differences found on the flag-on preview
Brief-version: 2
Branch: claude/match-home
Lane: normal, Sonnet. Repo 123constante/bachata-website. This is a continuation of PR #3035 (branch claude/match-home): push to the same branch, do not open another PR.
Size: 3 files, about 120 lines

## Goal
With flag organiserMatchHome ON (and organiserHomeV2 ON), /account/p3 Home at 390x844 matches the frozen mockup frames (docs/design/match/home/<case>.md). Flag OFF = today's screen exactly.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write it. This adds no field, state or option: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Context
Walk of the flag-on preview (screenshot 780px wide = 2x) showed these differences from the mockup frame "tonight":
- A header bar ("test org" with a chevron, the R4Header page switch, about 47 CSS px high) is drawn ABOVE the title "Home". The mockup has none: the title "Home" sits at the top, its text centre about 27px from the top of the screen. Hide R4Header on the Home path when the flag is ON, using the same R4PickerCtx pattern R4Shell.tsx already has for the exit bar. Flag OFF keeps the header.
- Because of that bar every block sits about 60 CSS px lower than in the mockup (card top border mockup y=58, live y=118). After the header is hidden, re-measure and fix any remaining offset (title margin, card margin, section heading gaps).
- The "Next 3 events" list and the "things waiting" list must each be ONE bordered box (1px, radius 16) with 1px dividers between rows (mockup: rows 61px apart, divider colour from the spec). The live walk showed per-row boxes in the waiting list; make them one box.
- Row sub-line in the mockup is "Fri 11 Dec · 12 sold" (short day, short month). Live shows "Friday 11 December". Use the short form with the sold count when the count is known; when it is not known show only the short date (never invent a number).
- Fonts must be "Inter Variable" everywhere on this screen (heading, rows, buttons, tabs text). Live looks heavier and wider than the mockup: check letter-spacing and weight against the spec JSON.
- Bottom tabs: the 4th tab reads "Team" live; the mockup says "You". That is the existing flag organiserLookYou; do NOT change it.

## What main lacks
- the Home header hidden when the flag is on -- grep: organiserMatchHome
- one divided box per list on the flag-on Home -- grep: r4mh-

## Files
- src/modules/organiser/p3/r4/R4Shell.tsx (only the header-hide branch for Home + flag)
- src/modules/organiser/p3/r4/R4HomeMatch.tsx (new)
- src/modules/organiser/p3/r4/r4HomeMatch.css (new)
- src/modules/organiser/p3/r4/__tests__/matchHome.flag.test.tsx (add: flag on hides the R4 header on Home; flag off keeps it)

## What to build
1. Read the specs for tonight, after, salesoff, draftnight, draftphoto, sthalf, stcheck, stmore, stpay, and the current files.
2. Fix every difference above, then compare every box in each spec (x, y, w, h, font size, weight, colour, radius, border) with the live DOM at 390x844 using your own browser; fix px differences. Content below the first 844px: scroll and compare to the same offsets in the spec.
3. Fill the PR body (PR #3035, TO FILL lines) with the two sections: "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:), ending with "0 new fields, 0 new states, 0 GAP".

## Do NOT touch
INVENTORY.md, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push to claude/match-home; tests green (tsc, r4 vitest folder); flag NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
