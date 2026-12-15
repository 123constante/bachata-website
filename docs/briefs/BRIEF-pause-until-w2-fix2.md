# BRIEF pause-until W2 fix2: the look (PR #3291, branch claude/pause-until-w2)

Owner click 2026-12-15: build the frozen mockup look AS DRAWN. Do not keep the light sheet.
Design: frozen mockup v3 https://claude.ai/artifact/SWMpAshV7Uce2xm38kaEBR . Exact CSS, sizes and text are in the spec JSON files under docs/briefs/pause-until-app/spec/ (cases back-on, blocked, error, loading, no-signal) on bachata-website branch brief/pause-until-w2. Ignore the first "nav" element in each (mockup tab-bar chrome).

INVENTORY FIRST: before any code, write docs/handover/pause-until-w2-fix2-INVENTORY.md. Start from docs/handover/pause-until-w2-fix1-INVENTORY.md (the "fix2" look gaps listed there). List every element of screens B, C, L, X, N from the spec JSON (box, text, size, colour, radius, spacing) and for each say: matches now / fixed here / cannot match (why). End with a coverage count "N of N elements match".

Build, literally from the spec JSON values (no restyle, no invented copy):
- the sheet colours, type sizes, radii and spacing of the mockup;
- a month-calendar date picker (not a list) for "Pick a date", limits tomorrow..today+365 (Europe/London) kept;
- skeleton loading (screen L) instead of a text line;
- red card and target box on the blocked (C) and error (X) screens;
- no-signal (N) as drawn.
Flag off stays the old sheet. If one element truly cannot be built, stop on that element only, list it under "Cannot match" in the handover, and build the rest.

Size: 4 files, 380 lines
Files: EventStatusSheets.tsx, eventStatus.css, pauseUntilSheet.test.tsx, one new small component file for the calendar (PauseCalendar.tsx).
Push on claude/pause-until-w2 only. Tests: vitest on touched files, tsc 0 errors. Do not edit the PR body. End the final commit subject with [worker-done <ticket>].
