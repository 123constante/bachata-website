## Summary
Pause until W8a (brief `docs/briefs/BRIEF-pause-until-w8a.md` on `brief/pause-until-w8a`). Behind the existing `flags.pauseUntil`; no new switch, nothing on screen changes.

What the baseline test showed: a retry after a LOST answer already reused the idempotency key and its first version, because `useV2Save` keeps keys per step content. The real gap was the other way round. After a DEFINITE refusal (`pause_blocked_by_bookings`, `series_not_paused`, `back_on_*`, `version_conflict`) the next send still reused the old key AND the old `expected_version`. Once the person fixed the cause (moved bookings, which bumps the version), every try was refused for the stale version.

- `data/pauseError.ts`: `pauseRanNothing(raw)` is the one rule. A network failure or a `retryable:` answer returns false: the write may have run, so keep the key. A known refusal returns true: the server ran nothing.
- `v2/saveNow.ts`: new opt `ranNothing`. When it says true after a failed run, `saveNow` drops the held attempt (`forget`), so the next send gets a new key at the current version. It is opt-in, so every other caller behaves as before.
- `v2/PausedCard.tsx` (Change the date) and `v2/useEventStatus.tsx` (pause confirm) pass `ranNothing: pauseRanNothing`.
- `v2/WhenSheet.tsx`: the `OnSave` opts type is now `SaveNowOpts`.

Brief deviation: the pause confirm lives in `useEventStatus.tsx`, not `EventStatusSheets.tsx` (the sheets are presentational), and the key hold lives in `saveNow`/`useV2Save`, so those files changed instead. Server fact (read-only `pg_get_functiondef`): `apply_aggregate_write_p5` replays only what is in `command_idempotency_p5`, and a refusal raises and rolls back, so a new key after a refusal can never double-run.

## Verified on real data
- Shapes surveyed: no row survey needed: the change is the client's key handling. Read-only check of prod `series_command_p5` / `apply_aggregate_write_p5` definitions: idempotent replay comes only from stored successful runs; refusals roll back.
- Checks run: `pauseRetryKey.test.tsx` (21 tests, through the real useSaveNow -> useV2Save -> series_command_p5 envelope, only supabase.rpc stood in). Before the fix the blocked and notPaused retries failed on the reused key; after it all 21 pass. Also all of `src/modules/organiser/p3` vitest (413 files pass), `npx tsc --noEmit -p .` 0 errors, `npm run check:mojibake` clean, `/code-review` low: no findings.
- NOT verified: a real lost answer against prod (no write allowed); the full CI job list was not run locally.

## Phone QA
- Sizes checked: 390x844 not walked: no visible change (keys only); the screens render the same markup.
- Walked: none; behaviour covered by the real-send-path tests above.
- Not verified: browser walk of the pause sheet and the paused card at 390x844 (no prod-shaped login in this sandbox).
