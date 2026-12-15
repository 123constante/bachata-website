# BRIEF pause-until W2 fix3: real nights only + look gaps (PR #3291, branch claude/pause-until-w2)

Independent review r2 of head fa254ab0 found one blocker and five look gaps. Fix exactly these. Read the review first if reachable; the list below is complete.
Design: frozen mockup v3 https://claude.ai/artifact/SWMpAshV7Uce2xm38kaEBR . Exact CSS, sizes and text are in the spec JSON files under docs/briefs/pause-until-app/spec/ on bachata-website branch brief/pause-until-w2 (git show). Clone literally; no restyle.

INVENTORY FIRST: before code, write INVENTORY.md at docs/handover/pause-until-w2-fix3-INVENTORY.md listing every field, state and option of the Pause sheet (admin app event model, current Website sheet, public page), file:line cited, GAPs listed, and each item below with the spec JSON values (size, colour, radius, text) you will use, and mark each fixed / cannot match. End with a coverage count "N of N elements match". Write it BEFORE building anything.

BLOCKER B1: PauseCalendar.tsx:35 enables every day tomorrow..today+365 and `nights` is never passed from EventStatusSheets.tsx:174. Only the event's own nights may be selectable (the weekday the event runs on, within tomorrow..today+365, Europe/London). Pass the event's weekday/nights from the existing event model into the calendar; all other days disabled as drawn in the mockup. Fix the two tests that lock in the wrong behaviour (one picks Thu 7 Jan on a Wednesday event): they must now assert Thu is NOT selectable and Wed 20 Jan is.

Look gaps (values from spec JSON):
- S1: Back-on box text 14px white, not 13px grey.
- S2: "Not sure yet" is a card as drawn, not plain text.
- S3: selected state background #3B2415 as drawn; the "Pick a date" tile shows selected once a date is chosen.
- S4: calendar sits inside the picker as drawn (not a separate screen); weekday labels and day-cell corner radii as in spec.
- S5: during save keep the picker and chosen date visible (skeleton must not replace them).
Out of scope: toast text "Paused until <day>" (belongs to W3).

Size: 4 files, 300 lines
Files: PauseCalendar.tsx, EventStatusSheets.tsx, eventStatus.css, pauseUntilSheet.test.tsx.
Push on claude/pause-until-w2 only. vitest on touched files, tsc 0 errors, npm run check:mojibake. Do not edit the PR body. End the final commit subject with [worker-done <ticket>].
