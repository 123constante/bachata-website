# Brief: extra date S3b fix5: the paused explanation line touches the left edge (flag organiserExtraDate, off)
Brief-version: 2
Branch: claude/extra-date-s3a
Lane: careful, Sonnet. Repo 123constante/bachata-website. Same PR (#3163).
Size: 1 file, 1 line
Design: docs/design/extra-date/48-floating-look.md on branch brief/extra-date-s3b (explanation line has a 16px side margin, like the rest of the page).

## Goal
On a paused event, "Make the event live again to add a date." is inset 16px from both screen edges at 390x844 with the live switches (organiserMatchEventPage off). Today it starts at x=0: the .ev2-page wrapper has no side padding without the shell, so .adf-why must bring its own. With the shell on (.evs-page) the wrapper already pads 16px, so it must not be doubled.

## What main lacks
- a side inset for the explanation line -- grep: adf-why

## Step 0: inventory first
Before changing code, write INVENTORY.md in your scratch area (not committed): every use of adf-why and the side padding of its parents with the shell on and off, file:line cited, GAPs listed. End your final message with a coverage count.

## Files
- src/modules/organiser/p3/v2/addDate.css (new)

## What to build
1. Add one rule after .adf-why: `.ev2-page:not(.evs-page) > .adf-why { padding: 0 16px; }`. If Step 0 shows .adf-why is not a direct child of the .ev2-page element, use a descendant selector with the same intent and say so.
2. Nothing else.

## Do NOT touch
Anything else. Calendar files, supabase/**, workflows, scripts/**, .env*.

## Done when
Existing tests pass; no handover file; last commit subject ends with the [worker-done ...] marker. Do not edit the PR title or body.
