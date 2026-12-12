# Brief: Organiser create: the closing flush remembers the keys it carries before it sends (P399 N7)
Brief-version: 2
Branch: claude/p399-create-close-flush-keys
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 2 files, about 120 lines

## Goal
On the organiser create screen (early create already landed), a field typed, sent by the closing-page flush, then emptied after the organiser reopens the draft, must be cleared on the server too. Today it stays. Logic and tests only: no visible change, no copy, no CSS, no new switch, no stored-data shape change (same `earlyKeys` list, same session-storage record). No design work, so no INVENTORY step.

## Background (facts read on origin/main by the orchestrator; re-check each before you rely on it)
- `syncFields` in `useCreateSave.ts` (about lines 226 to 262) builds `payload` from the draft, adds `null`/`[]` for every key already in `earlyKeys.current` that is no longer in the payload (the "emptied key is cleared" rule), sends, and ONLY AFTER the send returns does it add `Object.keys(payload)` to `earlyKeys.current` and call `rememberEarly()` (about line 259). The offline-failure branch does the same.
- The closing flush (`flush(true)`, `unload`, about line 536) sends with `runSeriesCommandKeepalive` while the page goes away. The page is gone before the code after the `await` runs, so `earlyKeys` and its stored copy never learn the keys that send carried.
- Result (P399 N7, review file 2990-r1 on branch claude/review-2990-r1): type a new field, close the tab (flush sends it), reopen the draft, empty the field before the first sync: `earlyKeys` lacks the key, so no null is sent and the value stays on the server.

## What main lacks
- the early-create fields sync (syncFields) records the keys it carried only AFTER the send returns, so a closing page that sends with keepalive never stores them and a field emptied after a reopen stays on the server -- grep: closeFlushKeysBeforeSend

## Files
- src/modules/organiser/p3/new/useCreateSave.ts
- src/modules/organiser/p3/new/__tests__/closeFlushKeys.test.tsx (new)

## What to build
1. TESTS FIRST. Write the new test file before the fix and run it against the UNFIXED hook: the main case must FAIL there. Paste the failing output lines in the PR body under "Red before the fix". Use the existing create-save tests in `src/modules/organiser/p3/new/__tests__/` as the pattern for rendering the hook with an early-landed draft (find them by grep for `useCreateSave`).
2. The fix, in `syncFields` only: right before the send (after the `sig`/`fieldsSent` skip checks, before `runSeriesCommand`/`runSeriesCommandKeepalive`), add `Object.keys(payload)` to `earlyKeys.current` (same de-dupe as today) and call `rememberEarly()`. Keep the existing after-send update (harmless, same set). Reason: a key sent, or possibly sent, may be on the server, same rule as the lost-reply branch. A key later refused by the server is then cleared with a null on a later sync; that is accepted and the same as the existing lost-reply behaviour.
3. Do not touch the `default_city_id` rule (never sent as null), `EMPTIED_VALUE`, `noteCreateKeys`, `readSentKeys`, or the hide-gap logic.
4. Tests (jsdom, hook or screen level like the neighbours): (a) main case: a send carrying key `name` is made through `flush(true)` (keepalive path) with the reply never arriving; remount the hook from the stored early record; empty `name`; the next sync sends `name: null`. Red before the fix. (b) normal send path still ends with the same stored keys as before. (c) a send skipped as unchanged (`fieldsSent === sig`) does not write the store. (d) `default_city_id` is still never sent as null.
5. Run: the unit tests of the touched folder, the whole unit suite, type check, `npm run lint`, `npm run pre-ship`. A red one that is also red on origin/main: report it, do not fix it.

## Rules for this job
- Read this brief with `git fetch origin brief/p399-create-close-flush-keys` then `git show FETCH_HEAD:docs/briefs/p399-create-close-flush-keys.md`. Never call `gh api`.
- Push the branch early (first commit as soon as the new test file exists), then push again as you go.
- Source files over 2 KB are written with the repo's safe-edit / safe-write scripts (see the project CLAUDE.md); keep CRLF or LF exactly as on main.
- JSX text uses HTML entities, never raw Unicode punctuation.
- Typed input is never lost on any error path in these tests.
- No new exports beyond what the tests need (the unused-export check must stay green).

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, workflows, scripts/**, .env*, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: none, no data shape change; the paths are the test cases / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: none, no visible change / - Walked: not walked, logic only / - Not verified: a real tab close on a phone); "Red before the fix" lines are in the PR body; tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker.
