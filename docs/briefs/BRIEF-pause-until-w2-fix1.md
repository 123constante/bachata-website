# BRIEF pause-until W2 fix1 (PR #3291, branch claude/pause-until-w2)

Design: frozen mockup v3 https://claude.ai/artifact/SWMpAshV7Uce2xm38kaEBR . Exact CSS, sizes and text are in the spec JSON files under docs/briefs/pause-until-app/spec/ (cases back-on, blocked, error, loading, no-signal), on bachata-website branch brief/pause-until-w2. Read them first.
Independent review to fix: docs/review/3291-r1.md on bachata-website branch claude/review-3291-r1 (read it in full first).

INVENTORY FIRST: before any code, write docs/handover/pause-until-w2-fix1-INVENTORY.md. List every element of screens B, C, L, X, N from the spec JSON (box, text, size, colour). For each say: built exactly / fixed now / cannot match (why). End with a coverage count "N of N elements match".

Fix, literally as the spec JSON says. The owner clicked Build this on this mockup: do not restyle it, do not invent copy.
- B1: "Not sure yet" is only a CHOICE. It shows "Paused with no date. We remind you after 30 days." and the main button becomes "Pause". Nothing saves until Pause is tapped. Fix the 2 test files that lock in one-tap save.
- B2: screen B shows the "Back on <Wed 20 Jan>" box and the line "Hidden from the calendar until then. It goes live by itself that morning." before saving.
- S1: error copy exactly "Try again, we could not check bookings" (eventStatusModel.ts near line 405).
- S2: date choices limited to tomorrow..today+365 (Europe/London). A too-far refusal gets its own line, not "Pick a day after today".
- S3: "Go to those dates" must navigate (pass onSeeDates in useEventStatus.tsx).
- N2: no-signal screen uses spec copy only.

B3 (look: colours, month calendar, skeleton, red card) is NOT in this brief; it is fix2. Do not restyle here. List in the INVENTORY every look gap you see as "fix2".

Size: 5 files, 300 lines
Files: EventStatusSheets.tsx, eventStatusModel.ts, useEventStatus.tsx, pauseUntilSheet.test.tsx, pauseUntilHook.test.tsx.
Flag off stays the old sheet. Push on claude/pause-until-w2 only. Tests: vitest on touched files, tsc 0 errors. End the final commit subject with [worker-done <ticket>].
