# pause-until W2 fix5 handover: inset card

Change: eventStatus.css, one added rule scoped to `.ev2-sheet.evs-sheet.evs-pu .ev2-sheet-panel` (left/right/bottom 16px, `max-height: calc(100% - 48px)`, `overflow-y: auto`) and radius `18px` on all four corners. V2Sheet, other sheets, scrim, close word, focus: untouched.
Test: `pauseUntilSheet.test.tsx` "inset card panel (fix5)" (22 tests pass): asserts the rule, and that no rule outside `.evs-pu` carries the inset and the generic `.evs-sheet` panel keeps `22px 22px 0 0`.

## Re-measure (F3, Chromium via Playwright, real v2.css + eventStatus.css, html font 13.5px, after the open animation)
| Element | Spec | Measured 390x844 | Measured 360x640 |
|---|---|---|---|
| Panel | x16 w358 | x16 w358, bottom 828 (=844-16), radius 18px | x16 w328, bottom 624 (=640-16) |
| Quick tile | w158 | x33 w158 | w143 (screen narrower) |
| Full button | w324 | x33 w324 | w294 |
| Red card | w324 | x33 w324 | w294 |
Content taller than the panel scrolls inside it (checked with a 700px spacer: scrollable, panel stays inside the screen).

## Verified / Not verified
Verified: vitest on touched file 22/22; static-DOM browser measurement above; check:mojibake clean; tsc -p tsconfig.app.json: 25 errors, none in touched files (pauseUntilSheet / eventStatus).
Not verified: a walk of the real app screen (the measurement used a static DOM with the real CSS, not the live sheet); calendar-open height in the real component; spec `back-on.json` not re-read (branch brief/pause-until-w2 not fetchable, widths taken from the brief); full vitest suite and full pre-ship not run.
tsc run on HEAD before this commit (26ff674 + fix5 working tree): 0 errors in branch files.
