# Handover: ev-shell-w1 (new event page frame)

Done: flag `organiserMatchEventPage`; `v2/EventShell.tsx` (pillOf, shortDate, top row, date row, footer, share sheet); `v2/eventShell.css`; `EditorV2.tsx` hides back link, tabs, chips, title, scope when flag on; `matchEventShell.flag.test.tsx` (14 tests pass, existing editorV2.shell test passes).

Left: no PR opened (gh not allowed in this run; open one from branch `claude/ev-shell-w1`). No 390x844 browser walk, no pixel compare with the drawing, no prod shape survey. Footer width is capped at 480px centred (brief says "page column"; check against drawing).

tsc run on HEAD before commit: 0 errors. check:mojibake clean. Not run: npm run lint, pre-ship, full unit suite.
