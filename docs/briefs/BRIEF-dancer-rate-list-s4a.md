# BRIEF: "rate events" list on Nights (S4a of dancer-rate-and-group)

Brief-version: 2
Size: 5 files, 400 lines
Repo: bachata-website. One PR. Do not merge or approve. Stop after the push and report.

Owner approved 2026-12-08 (design: mockup https://claude.ai/artifact/HbNTNk1JSqN2q1BUQNj45g, values pasted below).
Switch: `VITE_ENABLE_DANCER_RATE_AND_GROUP` via `DANCER_RATE_ENABLED()` in
`src/modules/dancer-app/screens/nights/heldRatings.ts`. Default OFF. Switch OFF = Nights exactly as today.
Dancer-area isolation: outside `src/modules/dancer-app/` change only tests. Run `npm run check:dancer-area-isolation`.

## What main lacks
- extends: a dancer with no nights sees an empty Nights tab and has nothing to rate. -- src/modules/dancer-app/screens/nights/NightsScreen.tsx

## First step: inventory (before any code)
Write `docs/handover/dancer-rate-list-INVENTORY.md`: every field, state and option of the Nights tab and the level
vote today, from the Website dancer app (NightsScreen.tsx, NightsOff.tsx, LevelVote.tsx, useSeriesLevelRating.ts,
heldRatings.ts, `getCalendarEvents`), the public event page's level control, and the admin app's level data (the RPCs
named below). Cite file:line for each, list GAPs, and end with a coverage count. Build only after it is written, and
confirm each state is unchanged with the switch off.

## Files
1. NEW `docs/handover/dancer-rate-list-INVENTORY.md`
2. NEW `screens/nights/RateList.tsx` (data, queries and screen)
3. NEW `screens/nights/rateList.css`
4. `screens/nights/NightsScreen.tsx` (wiring only)
5. NEW `screens/__tests__/dancerRateList.test.tsx`
Lazy-load RateList the way PartyWeekPicker is lazy-loaded; no new first-load weight. The 400 lines exclude the inventory.

## Where it shows (switch on, below the group box)
- No upcoming night and no past night: card "Went out lately?" / "Rate the dancing at the events you went to.",
  then the list. This replaces today's empty state; never a "nothing coming up" line.
- No upcoming night but has past nights: same card with a button "Rate your past events" that scrolls smoothly to
  the past nights section (its own LevelVote rows stay). No city list.
- Has an upcoming night: nothing new.
- Do not flash the list while nights are still loading.

## Data
- Events of the 7 London days before today (use lib/londonDate), dancer's home city only. Source
  `get_calendar_events_v2`; read its generated type: pass the include-past argument if it has one and report what you did.
- No home city: "Add your city to see events." plus a link to where the city is edited. No query.
- Drop cancelled rows. One row per series. Classes stay. One A to Z list by event name, no dates.
- My levels: ONE call `series_my_levels_p5_v1({ p_series_ids })` returns `{ ok: true, levels: { <id>: level | null } }`,
  max 200 ids per call. A series missing from `levels` is not public: leave it out. SELECT-only: you may read the
  function definition to confirm.
- "Show more events" adds the 7 days before the oldest window, no repeats, shows "Loading…" while it loads, and is
  gone after 4 weeks in total.

## Row behaviour
- One tap on a level saves with `rate_series_level_p5_v1({ p_series_id, p_level })`. No confirm step. That row's
  buttons are disabled while it saves. Saved: level stays filled, line "Rated. Tap another to change it."
- Refused for incomplete profile (`isProfileIncompleteError`), or profile known incomplete:
  `holdRating(userId, seriesId, level)`, keep it filled, line "Finish your profile to rate. Your answer is saved and
  will be sent when you finish." plus link "Finish my profile" (DANCER_WELCOME). Do NOT also fill the old one-hour
  slot: if the shared hook stashes it, clear it with `clearPendingLevelRating()`.
- Held answers (`heldRatingsFor(userId)`) show filled on return. Server levels show filled on return.
- Server message contains "organisers cannot rate their own event": "You can’t rate your own event.", nothing filled.
- Any other failure: nothing newly filled, "Couldn’t save your answer. Please try again."; the tap can be repeated.
- View-only mode (`useViewOnly`): buttons do not write.

## Whole-list states
- Loading "Loading…" (tabs keep working). Error "Couldn’t load the events. Please try again." + "Try again".
- None that week: "No events to rate that week." + "Show more events".

## Exact look (from the mockup; use the app's existing --b-* variables)
Intro card: margin 12px 16px 0 (match the screen's existing side spacing); border 2px solid var(--b-ink); radius 4px;
padding 12px; background var(--b-stub). Title 21px, weight 800, letter-spacing -.03em, line-height 1.1.
Text 14px, line-height 1.35.
Event row: margin-top 8px; border 2px solid var(--b-ink); radius 4px; background var(--b-stub). Name: block, padding
10px 12px 0, 14px bold, line-height 1.25.
Levels: grid 3 equal columns, gap 6px, margin 8px 12px 10px. Button min-height 44px; border 2px; radius 6px; 12px
weight 800. Labels exactly "Mostly beginners", "Mixed", "Strong" (no emoji).
- Mostly beginners: background #cdebd8, border #1f7a4d; filled: background #1f7a4d, text #fff.
- Mixed: background #fde5ad, border #a86a00; filled: background #f0a51e, text var(--b-ink).
- Strong: background #fbcdc4, border #c22f1c; filled: background #c22f1c, text #fff.
Message line: margin 0 12px 10px, 14px. Failure and own-event lines in #c22f1c bold.
Primary button: full width, min-height 46px, radius 23px, border 2px var(--b-red), background var(--b-red), white,
15px weight 800. Secondary ("Show more events", "Try again"): transparent, text and border var(--b-ink).
Use radiogroup / aria-checked like LevelVote. The word "social" never appears in our own copy.

## Tests
Switch off unchanged; the three "where it shows" cases; cancelled dropped and weekly series once, A to Z; non-public
series left out; one tap saves and fills; refused-incomplete is held; other failure fills nothing; own event message;
show more stops after 4 weeks; no city.

## What can go wrong when saving (design for each, one test each)
1. Two fast taps on one row: one write at a time per row; the last allowed tap is what shows.
2. Taps on two rows at once: each row keeps its own state; one result never repaints another row.
3. Offline or timeout: the failure line shows, nothing newly filled, an earlier saved level stays filled.
4. Sign-out or account switch while a save is in flight: the late reply writes nothing to storage and paints
   nothing for the new person.
5. Session expired (no user): no write, no held entry.
6. Leaving the tab mid-save and coming back: the row shows the server level or the held answer, never a guess.
7. Re-rating a held row: the new level replaces the held one, no duplicate.
8. A successful save for a series that also has a held answer: the held answer cannot later overwrite it.
9. `series_my_levels_p5_v1` fails: error state with "Try again", not an unfilled list that looks never rated.
10. "Show more events" tapped twice or failing: one fetch; a failure keeps the rows already shown.
If an existing helper cannot support one of these without touching a file outside the list, say so and stop.

## Source punctuation rule
`tests/client/dancerAppReviewFixes.test.ts` bans raw curly quotes, dashes, ellipsis and middle dot in EVERY file
under `src/modules/dancer-app` (tests and CSS included). Write them as escapes (`’`, `…`) and run that test.

## Checks
`npm run typecheck` (no new errors against main), touched and nights tests, the punctuation test above,
`npm run check:mojibake`, isolation check. PR body: Verified / Not verified and Phone QA blocks.
