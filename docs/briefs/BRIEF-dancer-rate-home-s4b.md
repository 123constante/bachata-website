# S4b: Home "Rate an event" card, held votes from past nights, group city line

Size: 5 files, 180 lines. Behind the existing switch `DANCER_RATE_ENABLED()` (VITE_ENABLE_DANCER_RATE_AND_GROUP).
Switch off: screens and saves are exactly as on main. Base: main with website#2936 merged.

## What main lacks
1. Home has no invitation to rate. A dancer who never marked a night sees no way to the rate list.
2. `screens/nights/LevelVote.tsx` still relies on the one-slot, 60 minute `lib/pendingLevelRating` when a vote is
   refused for an incomplete profile. It does not use the 7 day `heldRatings` store.
3. `screens/nights/PartyWeekPicker.tsx` can show "London group" while the cities list is still loading, even when
   there is only one city.

## Files
All under `src/modules/dancer-app/`.
1. `screens/home/RateInvite.tsx` (new). Card text, exactly: heading "Went out lately?", line "Rate the dancing at
   the events you went to.", one primary button "Rate an event" that goes to the Nights tab (`tabPath('nights')`).
   Reuse the classes in `screens/nights/rateList.css` (import it): `rl`, `rl-intro`, `rl-btn rl-primary`. If the
   button is a link, it must still look the same (centred text, 46px high). No new CSS file, no new colours.
2. `screens/home/poster/PosterHomePlain.tsx`: show the card just above the group box (`PartyWeekPicker`) when the
   switch is on, Home has finished loading, and there is no "Rate last night" card (`rate` is null). Never both.
3. `screens/nights/LevelVote.tsx`: switch on and `rate()` returns 'held': also call
   `holdRating(userId, seriesId, level)` and then `clearPendingLevelRating()`, so one store owns the answer. The
   existing "Finish your profile to rate." line stays. Switch off: unchanged.
4. `screens/nights/PartyWeekPicker.tsx`: show a city name in the joined and open states (text and aria label) only
   when `cities.isSuccess && list.length > 1`.
5. One test file under `screens/__tests__/`.

## What can go wrong (one test each)
1. Switch off: no card on Home, and LevelVote makes no `holdRating` call.
2. "Rate last night" is showing: no invite card.
3. Home still loading: no card, then it appears.
4. Button tap goes to Nights.
5. Held vote from a past night: it is in the 7 day store for this user and the one-slot store is empty.
6. A second held tap on the same series replaces the first level.
7. Saved or failed vote: nothing is written to the held store.
8. Profile completed later: the held answer is sent once, not twice (the existing sender plus LevelVote's replay).
9. Cities loading: no city name. One city: no city name. Two cities: name shown.

## Rules
- No raw curly quotes, dashes, ellipsis or middle dot in any file under `src/modules/dancer-app`
  (`tests/client/dancerAppReviewFixes.test.ts`).
- No new database calls. Do not edit `featureFlags.ts` or anything outside `src/modules/dancer-app` and `tests/`.
- Typecheck has pre-existing errors: add none. Commit with hooks on.
- Push the branch and stop. Do not open, merge or approve a PR.

## Design
Approved mockup (Home state): https://claude.ai/artifact/HbNTNk1JSqN2q1BUQNj45g
