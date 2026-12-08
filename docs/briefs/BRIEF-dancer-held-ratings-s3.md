# BRIEF: keep ratings until the profile is finished, and stop repeat welcome questions (S3 of dancer-rate-and-group)

Brief-version: 2
Size: 5 files, 250 lines
Repo: bachata-website. One PR. Do not merge or approve. Stop after the push and report.

Owner approved 2026-12-08. Switch: `VITE_ENABLE_DANCER_RATE_AND_GROUP`, default OFF, read at call time.
Switch OFF = both behaviours exactly as today. No new wording or screen, so no inventory step.
Do not touch `lib/featureFlags.ts` or `docs/design/` (dancer-area isolation check).

## What main lacks
- extends: only one held rating exists, for 1 hour, so a second tap overwrites the first. -- src/lib/pendingLevelRating.ts
- extends: a finished dancer opening /app/welcome is still asked the partner question. -- src/modules/dancer-app/screens/onboarding/OnboardingV3.tsx

## Files
All under src/.
1. NEW `modules/dancer-app/screens/nights/heldRatings.ts`
2. `modules/dancer-app/shell/DancerAppShell.tsx`: call `useSendHeldRatings()` once. Nothing else changes.
3. `lib/personScopedStorage.ts`: add `'dancer_app_held_ratings'` to `PERSON_SCOPED_LOCAL_KEYS` with a comment.
4. `modules/dancer-app/screens/onboarding/OnboardingV3.tsx`
5. NEW `modules/dancer-app/screens/__tests__/dancerRateS3.test.tsx`

## heldRatings.ts
- `DANCER_RATE_ENABLED = (): boolean => import.meta.env.VITE_ENABLE_DANCER_RATE_AND_GROUP === 'true'`.
- localStorage key `dancer_app_held_ratings`: array of `{ userId, seriesId, level, at }`. Level type is `SeriesLevel`
  from `hooks/useSeriesLevelRating`. Entries older than 7 days or malformed are dropped on read.
  Blocked or broken storage never throws.
- `holdRating(userId, seriesId, level)`: one entry per userId + seriesId (a newer tap replaces the level and time).
- `heldRatingsFor(userId)`: that person's live entries. (S4's rate list will call both; export them.)
- `useSendHeldRatings()`: switch on, signed-in non-anonymous user, not view-only (`useViewOnly`), and at least one held
  entry: read the profile through the SAME query the shell uses (`myDancerEditKey(user.id)` + `fetchMyDancerEdit`).
  When `profile.complete === true`, send the entries one at a time with
  `supabase.rpc('rate_series_level_p5_v1', { p_series_id, p_level })`. Must also fire when the profile becomes
  complete during the same visit (welcome then Home), not only on first mount. One send run at a time
  (StrictMode and re-renders must not double-send).
- After each send:
  - success: remove that entry, invalidate `['series-level-summary', seriesId]`.
  - server refused for good (error code `22023`, `P0002`, or `42501` with a message NOT containing
    `profile_incomplete`): remove it, never retry.
  - anything else (network, `profile_incomplete`, `28000`, 5xx): keep it for the next app open, no retry loop.
  - Remove only the exact entry sent (same `at`), so a newer tap made during the send survives.
- Silent: no toast, no screen. Never send an entry whose userId is not the signed-in user.
- Do not change `lib/pendingLevelRating.ts` (the signed-out 1 hour slot stays) or `LevelVote.tsx` (S4 does that).

## OnboardingV3.tsx
With the switch on, a profile is finished when NONE of `first_name`, `city`, `role`, `photo`, `started_year`,
`styles` is in `profile.strength.missing`. A finished profile resolves to `'done'` where the starting step is decided
(`const resumed = bioOnly ? 'bio' : ...`). Keep: `?step=bio` still shows bio; coming back from the photo screen
(`flag('get')`) still stays on the photo step; destination is `returnTo` else Home; leaving must use history replace
so browser Back does not loop (check `leaveFor`, report what you find); the funnel counter must not count a redirect.
A dancer partway through setup is not affected.

## Tests
Switch off: nothing sent, welcome as today. Three held entries all sent once the profile is complete; incomplete
profile sends none; refused entry removed; network error entry kept; another user's entry not sent; 8 day old entry
dropped; welcome redirect for a finished profile with partner unanswered; no redirect with photo missing; `?step=bio`
still shows bio.

## Checks
`npm run typecheck`, the touched tests, the onboarding and personScopedStorage tests green. First-load bundle budget:
report if the shell import changes it. No new dependency. PR body needs the Verified / Not verified block.
