# BRIEF pause-until W2 fix5: Pause sheet is an inset card as drawn (PR #3291, branch claude/pause-until-w2)

The 390x844 walk of head 26ff6742 found one visible difference from the frozen mockup, and the owner clicked "Fix to inset card" on 2026-12-15. Everything else matched (fonts, colours, radii, copy). Do exactly this; clone the mockup literally.
Design: frozen mockup v3 https://claude.ai/artifact/SWMpAshV7Uce2xm38kaEBR plus the spec JSONs under docs/briefs/pause-until-app/spec/ on branch brief/pause-until-w2 (git show). Measured in back-on.json: the panel is a `section` at x16, width 358, height 444.7, border 1px #493E57, background #201A27, radius 18px on ALL four corners, padding 16px, so content is 324 wide (tiles 158, buttons 324). The live panel is full width 390 with radius 18px 18px 0 0 (content 356, tiles 174).

INVENTORY FIRST: BEFORE any code, write INVENTORY.md at docs/handover/pause-until-w2-fix5-INVENTORY.md listing every field, state and option of the Pause sheet (default, quick tiles, calendar, Not sure yet, back-on box, busy, error/red card, no-signal toast, blocked, loading), file:line cited, GAPs listed, with the exact mockup width and x for each. End with a coverage count "N of N elements match". Write it BEFORE building anything.

F1 Inset card: scoped to `.ev2-sheet.evs-sheet.evs-pu` only (do NOT change other sheets or V2Sheet itself). The panel gets left/right margin 16px (so 358 wide at x16 on a 390 screen), bottom margin 16px, border-radius 18px on all four corners. Keep padding 16px, border and background. Keep the scrim, close word, focus behaviour and scroll as they are. Panel must scroll inside its own max-height (calendar open state is taller) and never clip the confirm button at 390x844 or 360x640.
F2 After the change, every content width equals the spec: tiles 158, full buttons and cards 324, calendar grid 324. Add a test that asserts the CSS rule exists for the panel (margin/radius) and that no rule outside `.evs-pu` changed.
F3 Re-measure at 390x844 and put the measured x/width of the panel, a tile, a full button and the red card in the handover, next to the spec values.
Out of scope: the paused event page (W3), toast text, anything not listed.

Size: 3 files, 120 lines
Files: eventStatus.css, one test file under src/modules/organiser/p3/v2/ (extend pauseUntilSheet.test.tsx), plus the handover INVENTORY doc.
Push on claude/pause-until-w2 only. Run vitest on touched files AND report the result, tsc 0 errors, npm run check:mojibake. Do not edit the PR body. End the final commit subject with [worker-done <ticket>]. Stop after the push and report.
