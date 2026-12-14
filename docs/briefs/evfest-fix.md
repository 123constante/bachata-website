# evfest-fix: review fixes for website#3218

Size: 3 files, 40 lines
Design: owner click 2026-12-14 "New top, keep the rest"; frozen picture = night-timeline mockup, case "fest". Only the fixes below.

Repo: 123constante/bachata-website. Work ON the existing branch `claude/evfest-top` (PR #3218, head e67ce4fd). Never run `gh api`; read this brief with `git fetch origin brief/evfest-fix && git show FETCH_HEAD:docs/briefs/evfest-fix.md`.

## Inventory first
Before editing, write `INVENTORY.md` in your report: every field, state and option these fixes touch (day squares, note and pill spacing, last-day date rule, sold-count card) against the current Website, admin app and public page, with file:line, GAPs listed. The full page inventory was in brief evfest-top. End with a coverage count.

All paths under `src/modules/organiser/p3/r4/`.

1. `R4FestivalTop.tsx:19`: drop the `export` on `FESTIVAL_ASK` (Knip Guard is red on it).
2. `R4FestivalTop.tsx:63`: day squares `flex: '1 0 104px'` becomes `flex: '0 0 104px'` (squares must not grow: 2-day and one-day festivals keep 104px squares).
3. `R4FestivalTop.tsx:72-73`: gap between the note and the pill row is 18px; gap between pills is 6px.
4. `R4FestivalTop.tsx:39` and `festivalDays.ts:15`: remove the `as unknown as string` cast; use `wallClockDateKey` and `wallClockHour` from `wallClock.ts`. An end with no time part must not move the last day back. Keep the existing tests passing and add that case.
5. `__tests__/r4NightFestival.test.tsx`: the "shown with a sold count" test builds no sold count. Build `m` with `door` and assert `r4-night-card` and `r4-night-big`.

No flag on, no DB change, no new dependency. Run targeted tests and eslint on changed files, push once with `[worker-done <ticket>]` on the final commit subject. Leave the PR description alone. Never merge or approve, never `--no-verify`.
