# BRIEF match-selling fix F2: guest sheet tiles spacing (flag organiserMatchSelling, flag off in prod)

Size: 1 files, 3 lines

Branch: claude/match-selling-fix-f (the existing fix-f branch and PR 3278; add one commit on top, do not open a new PR). Flag-on selectors only, flag-off output unchanged. Do not touch anything else.

INVENTORY first: add one line to docs/handover/INVENTORY.md for the tiles margin, with file:line.

An independent review of PR 3278 failed on one point. In src/modules/organiser/p3/v2/tickets-sheet.css line 24, the rule `.ev2-sheet.pm-sheet.tk-sheet.gs-sheet .ev2-sheet-panel .nh-tiles { margin-top: 8px; }` was sized as if the sheet body were a block. Adding pm-sheet makes the body a grid with a 10px gap (people.css line 28) and grid items do not collapse margins, so the space from the switch row to the tiles is now 10 + 8 = 18px. The mockup needs 8px in total (live before fix-f was 12px and the tiles must start 4px higher). Change that margin-top to -2px, so 10 + (-2) = 8px, and update the comment on that line to say why (grid gap 10px plus this margin gives 8px). Check nothing else in the file sets the tiles margin. Add a line to docs/handover/match-selling-fix-f.md about this change. Re-run the existing guest sheet unit test.

PR body: leave it as is.
