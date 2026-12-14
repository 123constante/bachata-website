# Brief: ev-d A, sheet skin on the date screens
Brief-version: 2
Branch: claude/ev-d-a
Lane: normal, Sonnet.

Size: 5 files, 80 lines
Design: frozen specs `docs/briefs/ev-d-spec/<case>.json` in this branch (element positions and CSS at 390x844) for ev-d-date-sheet, ev-d-repeats, ev-d-repeats-warn, ev-d-undo-ask, ev-d-past-date. Grep them, do not read them whole.

## Goal
These five date screens match their frozen drawings. Flag `organiserMatchEventPage`.

## What main lacks
- The Date and Repeats sheets (`.fd-sheet`) lack the shared sheet skin -- grep: `fd-sheet fd-ev` in src/modules/organiser/p3/v2 prints nothing.
- The undo-ask title wraps to two lines -- grep `white-space` in v2/nightChanged.css.
- The past-date sheet body has no gap between tiles and the "why" line -- grep `pst-date` in r4/pastSheets.css.

## Files
- src/modules/organiser/p3/v2/firstDate.css
- src/modules/organiser/p3/v2/RepeatSheetV2.tsx (className only)
- src/modules/organiser/p3/v2/WhenSheet.tsx (className only)
- src/modules/organiser/p3/v2/nightChanged.css
- src/modules/organiser/p3/r4/pastSheets.css

## What to build
1. New modifier `.ev2-sheet.fd-sheet.fd-ev` in firstDate.css, copying the block that already exists for `.evs-sheet` in v2/eventStatus.css (lines 2-8 and 33-35): scrim rgba(20,8,0,.45); panel padding 16px, flex column, gap 10px, max-height 94%, radius 22px 22px 0 0; header 40px high; title 700 19px; Close word 600 19px #b9481a; body gap 10px; `>*{flex:none}`. Check it beats the `.fd-sheet`/look.css title rules (title is 22px today).
2. Same file, scoped to `.fd-ev`: `.fd-main{margin:0}`, `.fd-ghost{border:1px solid #e8e2dc;border-radius:14px;font-weight:600;margin:0}`, `.fd-why{margin:0}`. Keep `.fd-p`/`.fd-err` margin, `.fd-input` and `.fd-day` as they are.
3. RepeatSheetV2.tsx (about line 39) and WhenSheet.tsx (about line 142): className `fd-sheet fd-ev`.
4. nightChanged.css: `.ev2-sheet.nc .ev2-sheet-title{flex:1 1 0;min-width:0;white-space:nowrap}`. The title stays on one line and may run under Close, as drawn (header 40px, Close at x=321.8).
5. pastSheets.css: `.ev2-sheet.pst-sheet [data-testid="pst-date"]{display:flex;flex-direction:column;gap:10px}`. Expected: tiles y=690.6, "why" y=810.5.

Expected y values, repeats: head 405.2, days 455.2, "Last date" 640.2, input 688.5, why 748.5, Done 776. repeats-warn: paragraphs 592.3 and 672.8, main button 718, ghost button 780.

## Do NOT touch
- `.fd-sheet` without `.fd-ev`: FirstDateSheet.tsx and GoLiveBar.tsx (create flow) must not change.
- Any other file.

## Done when
CI is green. Commit, push, `[worker-done <ticket>]` in the last commit subject.
Read this brief with `git fetch origin brief/ev-d-a && git show FETCH_HEAD:docs/briefs/ev-d-a.md`. Never run `gh api`.

## INVENTORY.md step
In the last commit message body, list the five cases, each "covered" or "not covered: why", ending with a coverage count "N of 5 covered".

## Verified on real data
- Shapes surveyed: style only; no data read changes.
