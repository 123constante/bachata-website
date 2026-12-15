# pause-until W2 fix4 handover (ticket dt_82e8c944e21c)

Brief: brief/pause-until-w2-fix4. INVENTORY: docs/handover/pause-until-w2-fix4-INVENTORY.md (24 of 25 match; #9 month arrows are a deliberate GAP).

## Done
- B1: `pauseNights()` (eventStatusModel.ts) builds the coming nights: not cancelled, not in series.removed_dates, >= tomorrow. useEventStatus passes it. PauseCalendar enables only `nightSet.has(key)`. max = last night or today+365, whichever is earlier. Month arrows stop there, and the shown month is clamped if the nights change. Prop comment updated (EventStatusSheets.tsx, `nights`).
- B2: the order is grid, Not sure yet, calendar card, Back-on box. Card #272030 / 1px #493E57 / r12 / 10px 12px. Weekday labels `M T W T F S S` 11px #ADA2B9. Days r12. Selected day #3B2415 / #FB8A3C / #FFA668 / 800. A tap keeps the calendar open. "Pick a date" is aria-pressed only when a calendar pick exists.
- B3: the no-date line is a card, 14px #F1ECF5.
- S1: the Back-on line is #F1ECF5, margin 0, lh 20.3px.
- S2: the skeleton (h1, 82px card, four 78px cards at .5, Loading) shows when `nights === null`. While saving, the picker and chosen date stay on screen.
- S3: while saving, calendar days and arrows are disabled. A refusal shows and resends the date that was sent (`sent`, reset on Back).
- N2 and N3: added a busy test and removed the trailing whitespace. Also added tests for: real nights only (cancelled, removed, off-weekday, past one-off, after the last night), the 365 cap, the skeleton, no nights, and a refusal keeping the sent date.
- Review r1 (one round, medium) fixes: no-nights line instead of a dead calendar, `sent` reset, month clamp, JSDoc placement, weekday header aria-hidden.
- Browser walk fix: the calendar card text was inheriting a near-black colour, so the month label rendered black. Now #f1ecf5.
- Outside the brief's file list:
  - useEventStatus.tsx (1 line, needed for removed_dates)
  - eventStatusModel.ts (`pauseNights`)
  - WhenSheet.tsx: `OnSave` now types `raw`. This was a tsc error from W2 itself.
  - pauseUntilHook.test.tsx: mock args typed. Also a tsc error from W2.

## Review notes left open (owner call)
- The workspace returns at most 100 occurrences (CONTRACT.md GAP A2). If future rows are cut off, the calendar stops at the last row returned. The brief asks for exactly this ("cap at the last known night").
- The skeleton is wired, but `ws.dates` is always an array when the sheet mounts, so in production it may never show. A real loading signal would need to come from the workspace query.
- The sheet is dark, from frozen mockup v3. dashboard-look.md says light-only. The brief wins.

## Verified
- vitest `src/modules/organiser/p3/v2/__tests__/pauseUntil*`: 24/24 pass. The whole p3/v2 folder passed 1498/1498 before the review fixes. The new tests failed 5 of 19 against the unfixed code.
- tsc run on the final tree (`tsc -p tsconfig.app.json --noEmit`, without react-router typegen): 25 errors repo-wide, 0 in branch files.
- `npm run check:mojibake`: clean. eslint on touched files: clean.
- Browser walk at 390x844 on a throwaway Vite harness, with prod-shaped data (weekly Wednesdays, a gap, a cancelled date). Checked: computed styles match the mockup values, order is right, 0 console errors, no horizontal scroll, and skeleton sizes are 82 / 78 at .5. Also walked busy (all days disabled, box unchanged) and no nights.

## Not verified
- Real-data shape survey against prod (Supabase): not run. In particular, how far ahead occurrences are stored versus the 100-row cap.
- The full CI job list run locally (`npm run lint` chain, e2e, pre-ship), and the PR checks on GitHub (gh api not allowed).
- Walk inside the real app route with a signed-in organiser. The harness rendered the sheet alone.
- Admin event model and public page: other repo, not readable here.
- The `.githooks/pre-commit` hook is not executable in this sandbox, so it did not run.
