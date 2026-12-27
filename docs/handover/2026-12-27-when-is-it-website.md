# Handover: "When is it?" website screens (PARTIAL)

Branch `claude/when-is-it-draw`. Brief: `docs/briefs/when-dates-website.md` on `brief/when-dates-website` (version 2).
Contract: `docs/briefs/when-dates-contract.md` on `main` of `123constante/bachata-admin` (merged). Its migration
`20270328100443_when_dates_server_v1` is live on production (checked in `supabase_migrations`, 2026-12-27).

**No screen has changed yet.** The logic under the sheet is built; every drawn screen is still to be moved in.

## Done
- `origin/main` (4aa45cc) merged into the branch.
- `src/modules/organiser/p3/v2/whenModel.ts`: pure. Event -> facts, choices -> next batch of commands, dates coming off, old-pattern suggestion, words. 24 tests in `__tests__/whenModel.test.ts`.
- `src/modules/organiser/p3/v2/useWhenDates.ts`: loads every coming date (contract section 7), previews, saves, one-night cancel / put back. **No tests, never run against a server.**
- `selfServeApi.ts`: `runBatchItems` (`preview`, `shown`). `runCommandBatch` now goes through it, same payload.

## Decisions already made (keep, or say why not)
- **First night later.** The contract says nothing about a start date. On an event with a rule, moving `default_start_date` later would remove dates that no preview names, so those nights are skipped (`series.skip_date`), after the rule is in. With no rule yet, `default_start_date` goes in the same batch, before the rule.
- A save is up to two batches: the change of rule, then (after reading the event again) the skips on the new dates. If the second fails the sheet stays open and Try again sends only what is left.
- Tonight is never removed by a switch (server: `occurrence_date > today`). The drawing counts it; the app must show the server's list.
- A stored `mode: custom` rule reads as "I pick the dates"; it is still a rule to the server, so `stop_repeating` goes first.
- Rules with no buttons (`unusual`): every other week, day of month, "except the last", more than one weekday, any end.
- Removing a saved picked date, or skipping a booked night, cancels at once with a reason (as drawn); it does not wait for Save.

## Left, in this order
1. **Sheet.** Move `screens/editor/WhenSheet.tsx` + `editor.css` to `p3/v2/WhenIsItSheet.tsx` / `.css` (`v2/WhenSheet.tsx` already exists: the night's time sheet). Wire to `useWhenDates`. Also `CancelReason.tsx`, and the `cancelAdditions.mjs` lines in `CancelNight.tsx`, only when `night` is passed so one-offs do not change.
   - While the preview runs: Save off and `REPEAT_COPY.checking`. `held` = the setup gate (call `openHeld()` on Save).
   - "People have booked this night." in the reason sheet when a night is booked but no tickets are sold.
   - Reload / Back: `beforeunload` plus a pushed history entry, as `AddDateForm.tsx`. Sign in: `stashPendingReturnTo` + `buildSignInHref`, choices in sessionStorage, reopen on return.
2. **Event page.** In `EditorV2.tsx`, format `recurring` and status live, draft or paused opens the new sheet wherever `setDatesOpen(true)` is called. Everything else keeps today's `DatesSheet`. Paused = read only.
   - Team member: only owner and manager can write (`_assert_can_edit_series_p5`). Role is in `useP3Home().data.organisers[].role`. The drawing makes the whole page untappable; that would also take Share and the door from them. Suggest: the banner plus hidden date controls, and say so in the PR.
   - Admin (past dates allowed): `useIsAdmin`.
3. **Create.** `p3/new/sheetsNameDate.tsx` from the drawing (drop `whenSaveTest`; error state needs a real failure).
4. **Home / My events.** Prompt in `R4HomeMatch.tsx` and `R4EventsMatch.tsx`. The drawing's test is `next === null && not draft`; real rows also hold ended events, one-offs and courses, so limit it to live recurring ones, and hide it from people who cannot edit. Load the event before drawing the sheet.
5. **Public page.** Parse `has_coming_date`; after `lifecycle_status`. `DateBlock`, `EventStickyActionBar`, share card and Google data.
6. **Words.** `has_raffle_entries` in `selfServeErrors.ts`; remove "ask the team" for picked dates in `organiser/events/schedule.ts` (the brief says `p3/events/`, which does not exist) and look at `REPEAT_WHY.custom`.
7. Tests for every `cases.json` state and the six situations; walk at 390x844 and 320; all PR checks.

## Production shapes (counts only, 2026-12-27, recurring events)
- Live: 21 weekly (49 to 53 coming dates each, so over the 30 limit), 6 monthly one-week, 1 monthly two-week, 1 "except the last", 1 stored date list, 13 with no rule (0 or 1 coming).
- Paused: 1 weekly. Draft: 2 weekly, 1 with no rule. 9 live events have a skipped date still to come. No event has a start date in the future.

## Checks
- tsc run on the code in this commit (`-p tsconfig.app.json`): 0 errors in branch files. `npx tsc --noEmit -p .` also passes but checks nothing: the root config has no files.
- `whenModel` and `organiser/shared` tests: 1552 passed. Mojibake and dancer-area isolation: pass.
- **`check-knip` is RED: 11 findings**, all in the two new files, because no screen imports them yet. Do not add them to the baseline.
- `p3/v2`, `p3/new` and `organiser/events` tests: 3360 passed.
- Full unit suite: did not finish (stopped at 560 s in this sandbox). Before that, 5 files had failures: `tests/eventViewCompat.contract`, `integrityCouldNotRun`, `latestEvents.contract`, `occurrenceProgram.contract`, `publicEventPageLineup.contract`. This branch does not touch them; not compared with `main`.
- Not run: lint, build, browser walk, the pre-push hook. Git skipped both hooks in this sandbox because `.githooks/*` is not executable here; `pre-commit` was run by hand after the first commit and passed.

## Pull request
**None is open.** `gh pr create` is refused in this environment (it needs GraphQL) and the ticket forbids `gh api`. Say in the PR body that no screen has changed until step 1 lands.

## Flags
The drawing turns on EVENT_SHEET_BAR, ORGANISER_LOOK_NIGHT, WAYS_IN_V2, ORGANISER_HOME_V2, ORGANISER_MATCH_HOME, ORGANISER_LOOK_EVENTS, ORGANISER_MATCH_MY_EVENTS, ORGANISER_MATCH_EVENT_PAGE, ORGANISER_EXTRA_DATE and GOING. The editor also needs ORGANISER_EDITOR_V2, and create needs ORGANISER_MATCH_CREATE. Production values are not checked: `api.vercel.com` is blocked in this environment.
