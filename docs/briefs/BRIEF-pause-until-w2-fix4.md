# BRIEF pause-until W2 fix4: real nights, calendar as drawn (PR #3291, branch claude/pause-until-w2)

Review r3 of head 8feeac44 blocked on three things fix3 did not fix. The full review is on bachata-website branch claude/review-3291-r3 (docs/review/3291-r3.md) if reachable; the list below is complete. Do exactly these; clone the mockup literally.
Design: frozen mockup v3 https://claude.ai/artifact/SWMpAshV7Uce2xm38kaEBR (read screen B source: `calcells()` and its CSS) plus the spec JSONs under docs/briefs/pause-until-app/spec/ on branch brief/pause-until-w2 (git show).

INVENTORY FIRST: before code, write INVENTORY.md at docs/handover/pause-until-w2-fix4-INVENTORY.md listing every field, state and option of the Pause sheet (admin app event model, current Website sheet, public page), file:line cited, GAPs listed, with the exact mockup value for each item below. End with a coverage count "N of N elements match". Write it BEFORE building anything.

B1 Nights: the calendar must enable ONLY the event's real coming nights, not every day of those weekdays. Build the set of coming nights (non-cancelled, not removed/tombstoned in ws.series.removed_dates, key >= tomorrow Europe/London) and use `disabled = !nightSet.has(key)`. Cap `max` and month navigation at the last known night or today+365, whichever is earlier. Past one-off nights on other weekdays must not open a weekday. Fix pauseUntilSheet.test.tsx:80: assert that a date after the last night, a cancelled date and an off-weekday date are all disabled, and that real nights are enabled. Update EventStatusSheets.tsx:111 prop comment to match.

B2 Calendar as drawn: order is grid, "Not sure yet", calendar card, Back-on box. Calendar sits in a card (bg #272030, 1px #493E57, radius 12, padding 10px 12px). Weekday labels `M T W T F S S`, 11px #ADA2B9. Day cells radius 12. Selected day: bg #3B2415, border #FB8A3C, text #FFA668, weight 800. Tapping a day keeps the calendar open (no close on pick). aria-pressed on the "Pick a date" tile only when a pick exists (not merely when the calendar is open), so two tiles never look selected.

B3 The line "Paused with no date. We remind you after 30 days." is a card (bg #272030, 1px #493E57, radius 12, padding 10px 12px) with 14px #F1ECF5 text, not plain text.

Should fix:
- S1 Back-on box line: color #F1ECF5, margin 0, line-height 20.3px, no 4px gap.
- S2 Loading: render the skeleton from loading.json (h1, one 82px card, four 78px cards at opacity .5, then "Loading") while ws.dates is unknown. While SAVING keep the picker and chosen date visible, no skeleton.
- S3 While saving, calendar days and tiles are disabled (pass busy to PauseCalendar). On a refusal, "Your date is kept" shows the date that was sent.
- N2 Add a test: pick a date, set busy, assert the Back-on box text is unchanged and tiles and calendar days are disabled.
- N3 Remove the trailing whitespace at pauseUntilSheet.test.tsx:125.
Out of scope: toast text (W3).

Size: 4 files, 380 lines
Files: PauseCalendar.tsx, EventStatusSheets.tsx, eventStatus.css, pauseUntilSheet.test.tsx (plus the handover INVENTORY doc).
Push on claude/pause-until-w2 only. Run vitest on touched files AND report the result, tsc 0 errors, npm run check:mojibake. Do not edit the PR body. End the final commit subject with [worker-done <ticket>].
