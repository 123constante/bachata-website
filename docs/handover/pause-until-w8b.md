# Handover: pause-until W8b (dispatch ticket dt_b3143a139eba)

Branch `claude/pause-until-w8b`, based on origin/main `6f6075f` (W8a #3325 merged; admin M2 confirmed live in prod by read-only SELECT).
Code commit `1fb7f89`. tsc run on 1fb7f89: 0 errors in branch files.

## Done
- Brief DO 1-4 and the failure list, all tested (see PR body below).

## Left / next steps
- **No PR opened:** the run's rules forbid `gh api` (the only working GitHub route here), so the orchestrator or owner opens the PR from this branch with the body below (both body checkers exit 0 on it).
- Preview URL: Vercel API blocked by this session's network policy (needs owner).
- PR checks per job: not read (no GitHub API). Locally: unit tests green, tsc clean in touched files, mojibake clean; `npm run lint` has 8 red links, all pre-existing on main in files not touched here.

## PR body (ready to paste)

Pause until a date, website slice W8b (brief `docs/briefs/BRIEF-pause-until-w8b.md` on `brief/pause-until-w8b`). Behind the existing `flags.pauseUntil`; switch OFF is unchanged. Ticket dt_b3143a139eba.

## What changed
- `pauseError.ts`: `parseNights` accepts `occurrence_id: null` (admin M2: day tickets sold for a date with no night row). New `BlockedNight { date; occurrenceId: string | null }`. A null id with no date, a non-string non-null id, or a missing id is still kind `other`. `back_on_not_after_old` maps to kind `date` (existing wording "Pick a day after today").
- Blocked sheet (`EventStatusSheets.tsx`): a null-id row shows `<date> · Day tickets sold for this date` (copy in `PAUSE_UNTIL.dayTicketsOnly`, entity in JSX) and taps to the series' tickets screen (`onSeeTickets`, 44px row). A row with an id is the date, as today. Keys are by index, so duplicate dates do not clash.
- `pauseFailure` (`eventStatusModel.ts`) keeps the ids (sorted by date) instead of dropping them.
- Push back: `setBackOnCommand(b, { afterCurrent: true })` when the PausedCard is in push mode (email Push back link) -> payload `{back_on, after_current: true}`. Change the date never sends it; with no opts the payload is exactly `{back_on}` as before.
- Wiring: `PausedCard`/`EveryBody` pass `onOpenTickets`, `useEventStatus` passes `p.onOpenTickets` (each closes the sheet first).
- Files outside the brief's list (needed for the wiring, all small): `seriesCommands.ts`, `eventStatusModel.ts`, `PausedCard.tsx`, `EveryBody.tsx`, `useEventStatus.tsx`; tests in a new `pauseUntilW8b.test.tsx`.

Preview: needs owner: the Vercel API is blocked by this session's network policy, so the preview URL could not be read (Vercel builds it from the push).

## Verified on real data
- Shapes surveyed: prod (read-only SELECT): admin M2 is live: `_cmd_series_set_back_on_p5` accepts exactly `{back_on, after_current?: boolean}` and raises `invalid_payload: back_on_not_after_old`; `_series_pause_return_set_v1` emits `{"date", "occurrence_id": null}` rows for day-only dates, merged and sorted with night rows (so a date can appear twice, night + day). Counts: 4 paused series, 2 pause rows (both with back_on), 7 day ticket types, 2 future (series, day) pairs with no night row (the null-row case exists in prod).
- Checks run: vitest on `p3/data/__tests__/pauseError.test.ts` and all of `p3/v2/__tests__` (120 files, 1586 tests green), incl. the failure list: only null rows, 100 rows, duplicate dates, null id with missing date (`other`), switch off; push vs change payload; `back_on_not_after_old` -> date wording. `tsc --noEmit -p .`: 0 errors in touched files. `check:mojibake` clean. `/code-review` (one round, low): no findings. `npm run lint`: 8 links red, all in files this PR does not touch (e.g. `journey-grid` dangling e2e ref, `lint:architecture` person-page legacy fields), pre-existing on main.
- NOT verified: a real refusal from prod (no write allowed from here); the new tests were not run against the unfixed code (feature, not a bug fix); preview deploy and PR checks not read (Vercel and GitHub API not reachable from this session).

## Phone QA
- Sizes checked: 390x844 (Chromium, local Vite, the real `PauseUntilSheet` in change mode with a mixed refusal: night, day-only, night).
- Walked: blocked sheet rows read `Wed 23 Dec` / `Sat 26 Dec · Day tickets sold for this date` / `Wed 30 Dec`; the day-only row is a 298x44 tap target, page scrollWidth 390 (no side scroll), tapping it fires the tickets handler, not dates.
- Not verified: the full organiser page with the flag on and a real paused series (walk used an isolated render of the sheet); a real phone.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiAyZkDPMbsNonp8mV6

## INVENTORY.md (blocked sheet, fix dt_2261bdc00344; file:line on the fixed code)
| # | String / control | Where | Status |
|---|---|---|---|
| 1 | Title "Can't pause yet" / "Can't change the date yet" | eventStatusModel.ts:187, :212; EventStatusSheets.tsx:174 | OK: no "cancel" wording, unchanged (brief 4) |
| 2 | Head "N dates [before D] have people booked" | eventStatusModel.ts:188; EventStatusSheets.tsx:176 | OK: no "cancel" wording, unchanged (brief 4) |
| 3 | Row: night "Wed 23 Dec" | EventStatusSheets.tsx:181 | OK |
| 4 | Row: day-only "<date> · Day tickets sold for this date" (taps to tickets) | eventStatusModel.ts:dayTicketsOnly; EventStatusSheets.tsx:177-180 | OK |
| 5 | Help, no day-only rows (pause / change) | eventStatusModel.ts:blockedHelp, changeBlockedHelp | unchanged |
| 6 | Help, all day-only (pause / change) | eventStatusModel.ts:blockedHelpDayOnly, changeBlockedHelpDayOnly | FIXED (was "Cancel those dates first": GAP) |
| 7 | Help, mixed (pause / change) | eventStatusModel.ts:blockedHelpMixed, changeBlockedHelpMixed | FIXED (GAP) |
| 8 | Button "Go to those dates" (evs-see-dates) | EventStatusSheets.tsx:184 | FIXED: hidden when all rows day-only (GAP: pointed at dates that cannot be cancelled) |
| 9 | Button "Pick another day" (evs-pick-another) | EventStatusSheets.tsx:185 | OK, always shown |
Coverage: 9 items, 3 GAPs found (6, 7, 8), 3 fixed, 0 left; items 1-2 checked per brief 4 and left alone.

## Fix run dt_2261bdc00344 (blocked wording)
- Tests (table 3 mixes x pause/change): run on unfixed code first: all-day-only and mixed failed (4 red); after fix p3/v2 suite 119 files / 1581 tests green. tsc: 0 errors in touched files (checked after fix). check:mojibake clean.
- Not verified: 390x844 browser walk (not run in this session), preview URL, PR check status (no GitHub API here), real prod refusal.
