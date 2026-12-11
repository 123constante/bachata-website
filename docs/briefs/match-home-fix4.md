# Brief: Home match, drafts note spacing (draftphoto)
Brief-version: 2
Branch: claude/match-home
Lane: normal, Sonnet. Repo 123constante/bachata-website. Continuation of PR #3035 (branch claude/match-home): push to the same branch, do not open another PR.
Size: 2 files, about 10 lines

## Goal
Fixture walk at head 7cf3800f8 diffed against plans/specs/night-timeline/draftphoto.png: only the manager note "Only the owner can delete a draft." still differs in layout (live pushes everything below it down about 14px). Fix ONLY this.

## Inventory first (no change)
INVENTORY.md exists at the repo root. Read it, do NOT write it. This adds no field, state or option: end the PR body with the coverage count "0 new fields, 0 new states, 0 GAP".

## Diffs found (live vs mockup)
1. The drafts note: mockup is font-size 13px, line-height 17.55px, margin "-8px 0px 14px", color #6b5f57, display block. Live uses the shared class r4mh-note (14px, margin 0 0 14px). Add a class r4mh-note-d in r4HomeMatch.css with exactly the mockup values and use it on the Drafts note element (data-testid r4-drafts-note) in R4HomeMatch.tsx. Leave r4mh-note unchanged for its other uses.

## What main lacks
- extends: the Drafts block on the flag-on Home -- grep: See all drafts

## Files
- src/modules/organiser/p3/r4/R4HomeMatch.tsx (new on branch claude/match-home)
- src/modules/organiser/p3/r4/r4HomeMatch.css (new on branch claude/match-home)

## What to build
0. Write INVENTORY.md first (admin + Website + public, file:line); report the coverage count at the end. Existing INVENTORY.md at repo root already covers this screen: read it.
1. Add the class and use it, as in Diffs found item 1. Font stack stays "Inter Variable".
2. Run tsc and the r4 vitest folder; all stay green.
3. Flag organiserMatchHome stays OFF everywhere.

## Do NOT touch
INVENTORY.md, EventCalendar.tsx, calendar/*, useCalendarEvents.tsx, src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not under Files.

## Done when
One push to claude/match-home; tests green (tsc, r4 vitest folder); flags NOT enabled anywhere; last commit subject ends with the [worker-done ...] marker.
