# Brief: extra date S3b fix4: the add button is hidden under the bottom menu (flag organiserExtraDate, off)
Brief-version: 2
Branch: claude/extra-date-s3a
Lane: careful, Sonnet. Repo 123constante/bachata-website. Same PR (#3163).
Size: 1 file, 3 lines
Design: docs/design/extra-date/48-floating-look.md on branch brief/extra-date-s3b (button floats above whatever is fixed at the bottom).

## Goal
"+ Add a date" is fully visible and tappable at 390x844 with the live switches (organiserR4 on, organiserMatchEventPage off). Today only a sliver shows: .adf-fab sits at bottom 20px with z-index 30, under the 64px .r4-tabs bar (also z-index 30). A phone walk of the flag-on preview could not tap it.

## What main lacks
- a floating button that clears the bottom menu -- grep: adf-fab

## Step 0: inventory first
Before changing code, write INVENTORY.md in your scratch area (not committed): every use of adf-fab and adf-fab-bar, and every bar fixed or sticky at the bottom of the editor page, file:line cited, GAPs listed. End your final message with a coverage count.

## Files
- src/modules/organiser/p3/v2/addDate.css (new)

## What to build
1. .adf-fab: bottom becomes calc(var(--tabbar-h, 64px) + env(safe-area-inset-bottom, 0px) + 20px).
2. .adf-fab-bar: bottom becomes calc(84px + env(safe-area-inset-bottom, 0px)). It must stay after .adf-fab so it still wins.
3. Nothing else.

## Do NOT touch
Anything else. Calendar files, supabase/**, workflows, scripts/**, .env*.

## Done when
Existing tests pass; no handover file; last commit subject ends with the [worker-done ...] marker. Do not edit the PR title or body.
