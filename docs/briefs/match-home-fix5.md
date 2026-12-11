# Brief: Home match, bottom nav labels sit 1px low and look light
Brief-version: 2
Branch: claude/match-home
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continuation of PR #3035 (branch claude/match-home): push to the same branch, do not open another PR.
Size: 2 files, about 8 lines

## Goal
Opus side-by-side of the 8 Home fixture cases (head f835fe5c0): everything matches except the bottom nav labels (Home, Events, Tickets, You), which sit about 1px lower than the mockup and look lighter. Spec nav (plans/specs/night-timeline/tonight.json, nav + buttons): nav 64px high, border-top 1px #e4dbd2; each tab 63px high, flex column, gap 4px, label font-size 12px, font-weight 600, line-height 16.2px (1.35), colour #5f5248, active tab #a8461a (600); icon 20px at y 792.4. Live (r4.css .r4-tab) has no line-height (normal, about 14.5px), so the icon and label group sits lower; and the new tab values (.r4-tabs-you, 600 / #5f5248 / #a8461a) only apply behind flag organiserLookYou.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write it. This adds no field, state or option: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Diffs found (live vs mockup)
1. In R4Shell.tsx the nav className must also include the new-look tab tokens when matchHome is true (the Home match screen), even if organiserLookYou is off: use `youTabs || matchHome` for the className choice, and add a class r4-tabs-mh next to it ONLY when matchHome is true.
2. In r4.css add `.r4-tabs-mh .r4-tab { line-height: 16.2px; }` (nothing else). Do NOT change .r4-tab, .r4-tabs-you or any rule other screens use: other screens' matches are proven on the current values.
3. Fixture: do not touch.

## What main lacks
- extends: the new-look bottom tab tokens (flag organiserLookYou) -- grep: r4-tabs-you

## Files
- src/modules/organiser/p3/r4/R4Shell.tsx (extends main)
- src/modules/organiser/p3/r4/r4.css (extends main)

## What to build
0. Write INVENTORY.md first (admin + Website + public, file:line); report the coverage count at the end. Existing INVENTORY.md at repo root already covers this screen: read it.
1. Make the two changes above. Font stack stays "Inter Variable".
2. Run tsc and the r4 vitest folder; add one vitest row: matchHome on gives the nav both classes r4-tabs-you and r4-tabs-mh; matchHome off gives neither extra class when organiserLookYou is off (put it in an existing r4 test file only if it is under Files; otherwise skip the row and say so).
3. Flag organiserMatchHome stays OFF everywhere.

## Do NOT touch
INVENTORY.md, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push to claude/match-home; tests green (tsc, r4 vitest folder); flags NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
