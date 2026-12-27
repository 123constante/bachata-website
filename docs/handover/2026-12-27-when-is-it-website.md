# Handover: "When is it?" website screens (PARTIAL)

Branch `claude/when-is-it-draw`. Brief: `docs/briefs/when-dates-website.md` on `brief/when-dates-website` (version 2).
Contract: `docs/briefs/when-dates-contract.md` on `main` of `123constante/bachata-admin` (merged). Its migration
`20270328100443_when_dates_server_v1` is live on production (checked in `supabase_migrations`, 2026-12-27).

**Steps 1 and 2 are built** (part 2 brief `docs/briefs/when-is-it-sheet.md`): the sheet, its reason step, and the organiser event page.
Steps 3 to 6 are being built on `claude/when-is-it-rest`.

## Done
- `origin/main` (4aa45cc) merged into the branch.
- `src/modules/organiser/p3/v2/whenModel.ts`: pure. Event -> facts, choices -> next batch of commands, dates coming off, old-pattern suggestion, words. 24 tests in `__tests__/whenModel.test.ts`.
- `src/modules/organiser/p3/v2/useWhenDates.ts`: loads every coming date (contract section 7), previews, saves, one-night cancel / put back. Tests in `__tests__/useWhenDates.test.tsx`. **Never run against the real server.**
- `selfServeApi.ts`: `runBatchItems` (`preview`, `shown`). `runCommandBatch` now goes through it, same payload.

## Decisions already made (keep, or say why not)
- **First night later.** The contract says nothing about a start date. On an event with a rule, moving `default_start_date` later would remove dates that no preview names, so those nights are skipped (`series.skip_date`), after the rule is in. With no rule yet, `default_start_date` goes in the same batch, before the rule.
- A save is up to two batches: the change of rule, then (after reading the event again) the skips on the new dates. If the second fails the sheet stays open and Try again sends only what is left.
- Tonight is never removed by a switch (server: `occurrence_date > today`). The drawing counts it; the app must show the server's list.
- A stored `mode: custom` rule reads as "I pick the dates"; it is still a rule to the server, so `stop_repeating` goes first.
- Rules with no buttons (`unusual`): every other week, day of month, "except the last", more than one weekday, any end.
- Removing a saved picked date, or skipping a booked night, cancels at once with a reason (as drawn); it does not wait for Save.

## Built in part 2
- `WhenIsItSheet.tsx`, `CancelReason.tsx`, `whenIsIt.css`; `CancelNight.tsx` has the drawing's additions behind `night` (one-offs unchanged).
- `EditorV2.tsx`: format `recurring` and status live, draft or paused opens the sheet. Every other event keeps `DatesSheet`.
- `__tests__/whenIsIt.cases.test.tsx`: every state in the drawing's `cases.json`, with its words, and the six situations.
- Team member: banner plus hidden date controls (`.when-team`); Share and the door stay. **It cannot show today:** `organiser_home_v1` lists only pages the person owns or manages, and the event read (`admin_event_workspace_p5`) refuses everyone else, so they are stopped before this page. It is there for the day the server lets them read.
- Added words (not in the drawing): "Loading your dates", "We could not load your dates.", and the app's own refusal sentence after "Not saved. Your choices are still here."
- A date skipped somewhere else while the sheet is open stays skipped.
- `goLiveFixWire.test.tsx`: the red dates mark on a repeating draft now opens the new sheet, so that test expects it (was the dates list).
- The "+ Add a date" button on the night tab still opens its own form, as before.

## To check on the real server
- Weekly event with about 50 coming dates to "I pick the dates": the limit is 30, and nobody has seen what `series.stop_repeating` answers there. A refusal is shown on the sheet; nothing is lost.
- One real save of each kind, on a test event.

## Left, in this order
3. **Create.** `p3/new/sheetsNameDate.tsx` from the drawing (drop `whenSaveTest`; error state needs a real failure).
4. **Home / My events.** Prompt in `R4HomeMatch.tsx` and `R4EventsMatch.tsx`. The drawing's test is `next === null && not draft`; real rows also hold ended events, one-offs and courses, so limit it to live recurring ones, and hide it from people who cannot edit. Load the event before drawing the sheet.
5. **Public page.** Parse `has_coming_date`; after `lifecycle_status`. `DateBlock`, `EventStickyActionBar`, share card and Google data.
6. **Words.** `has_raffle_entries` in `selfServeErrors.ts`; remove "ask the team" for picked dates in `organiser/events/schedule.ts` (the brief says `p3/events/`, which does not exist) and look at `REPEAT_WHY.custom`.
7. For steps 3 to 6: tests for every `cases.json` state and the six situations; walk at 390x844 and 320; all PR checks.

## Production shapes (counts only, 2026-12-27, recurring events)
- Live: 21 weekly (49 to 53 coming dates each, so over the 30 limit), 6 monthly one-week, 1 monthly two-week, 1 "except the last", 1 stored date list, 13 with no rule (0 or 1 coming).
- Paused: 1 weekly. Draft: 2 weekly, 1 with no rule. 9 live events have a skipped date still to come. No event has a start date in the future.

## Checks (part 2)
- tsc run on the last code commit (`-p tsconfig.app.json`): 0 errors in branch files.
- Full unit suite, in parts: 17 tests fail in 6 files, the same 17 on `main` (96d11447e). They are 5 database contract files in `tests/` and `allEventsList.city`.
- `check-knip`, `check:mojibake`, `check:dancer-area-isolation`: pass.
- `npm run lint`: 8 links fail, the same 8 on `main`.
- Browser walk with made-up data in production shapes (52 weekly dates, bookings, a cancelled night) and a pretend server: 17 states at 390x844 and 320x640, nothing spills sideways.
- Not run: the real server, a real phone, sign-in round trip in a browser (covered by a unit test), CI (no PR).

## Pull request
**None is open.** The part 2 brief says the orchestrator opens it.

## Flags
The drawing turns on EVENT_SHEET_BAR, ORGANISER_LOOK_NIGHT, WAYS_IN_V2, ORGANISER_HOME_V2, ORGANISER_MATCH_HOME, ORGANISER_LOOK_EVENTS, ORGANISER_MATCH_MY_EVENTS, ORGANISER_MATCH_EVENT_PAGE, ORGANISER_EXTRA_DATE and GOING. The editor also needs ORGANISER_EDITOR_V2, and create needs ORGANISER_MATCH_CREATE. Production values are not checked: `api.vercel.com` is blocked in this environment.
