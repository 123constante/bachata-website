# Handover: pause-until W8a (retried pause / date change and its idempotency key)

Ticket dt_019493e024c9. Branch `claude/pause-until-w8a`. Base origin/main 252dd83.

## Done
- Baseline test first (real send path): a retry after a LOST answer already kept ONE key and its first version (useV2Save holds keys per step content). No change needed there; the tests now pin it.
- Real gap fixed: after a DEFINITE refusal (blocked by bookings, not paused, bad back-on date, version_conflict), the next send reused the old key and the stale expected_version. Now `pauseRanNothing` (data/pauseError.ts) + `saveNow` opt `ranNothing` drop the held attempt, so the next send gets a new key at the current version. This is opt-in: only PausedCard `change` and the useEventStatus `pauseUntil` confirm pass it.
- Tests: `src/modules/organiser/p3/v2/__tests__/pauseRetryKey.test.tsx` (21). Same key after an unknown answer (both screens, plus `retryable:`); same key and first version though a refetch moved the version; new key after a success; new key when the date differs (both screens); double tap while busy sends once; card unmounted and remounted keeps the key; notPaused then a later change is a new key at the new version; blocked then the same date is a new key at the new version; flag off sends the plain pause unchanged; the rule table.
- PR body ready at `docs/handover/pause-until-w8a-pr-body.md` (both label checks exit 0).

## Deviations from the brief
- The pause confirm is in `v2/useEventStatus.tsx`, not `EventStatusSheets.tsx` (unchanged). The key hold is in `saveNow.ts`/`useV2Save`, so `saveNow.ts`, `WhenSheet.tsx` (OnSave opts type) and `data/pauseError.ts` changed too.
- Definite refusal: a NEW key (per the brief). saveModel.ts only drops on version_conflict; refusals are safe either way server-side (they roll back, nothing is stored to replay).

## Verified
- vitest: the new file passes 21/21; the blocked and notPaused cases failed before the fix. All of src/modules/organiser/p3: 413 files pass.
- tsc run on 1b19dd1: 0 errors in branch files (whole project 0).
- check:mojibake clean. /code-review (low): no findings.
- Read-only prod function definitions: replay only from command_idempotency_p5 rows; a refusal raises and rolls back.

## Not verified
- PR NOT opened: this run was told never to call gh api, and gh porcelain is refused in this sandbox. Next step: open the PR from `claude/pause-until-w8a` with the body file above, then add the preview URL.
- Browser walk at 390x844 (no visible change; no login in this sandbox). Full CI job list not run locally (only vitest p3, tsc, mojibake). A real lost answer against prod was not tested (read-only).
