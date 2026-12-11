# Brief: Home match, digits drawn too wide (tabular numbers on)
Brief-version: 2
Branch: claude/match-home
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continuation of PR #3035 (branch claude/match-home): push to the same branch, do not open another PR.
Size: 2 files, about 4 lines

## Goal
Opus side-by-side at head 6fc5d89ff: everything matches except numbers. The shell root `.r4-look` in r4.css sets `font-variant-numeric: tabular-nums`; the mockup (plans/organiser-mockups/night-timeline.html) does not, so every line with digits ("Fri 11 Dec · 12 sold", "Nearly there: 1 of 3 done", "9 of 12 are in.") is 2 to 9 px wider live than in the mockup.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write it. This adds no field, state or option: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Diffs found (live vs mockup)
1. In src/modules/organiser/p3/r4/R4Shell.tsx the root div className gains the extra class `r4-mh` only when `matchHome` is true (keep it a plain string join, nothing else about the div changes).
2. In src/modules/organiser/p3/r4/r4.css add one rule right after the `.r4-look` block: `.r4-look.r4-mh { font-variant-numeric: normal; }`.
No other rule changes. The class only exists when organiserMatchHome is on, so no other screen is affected.

## What main lacks
- extends: the Home match shell class -- grep: matchHome

## Files
- src/modules/organiser/p3/r4/R4Shell.tsx (new on branch claude/match-home)
- src/modules/organiser/p3/r4/r4.css (new on branch claude/match-home)

## What to build
0. Write INVENTORY.md first (admin + Website + public, file:line); report the coverage count at the end. Existing INVENTORY.md at repo root already covers this screen: read it.
1. Make the two changes above.
2. Run tsc and the r4 vitest folder; both stay green.
3. Flag organiserMatchHome stays OFF everywhere.

## Do NOT touch
INVENTORY.md, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push to claude/match-home; tests green (tsc, r4 vitest folder); flags NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
