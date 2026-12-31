# Review 3969-r1: delete-account counts (PR #3969, head fb576e30191c6ba3b84f711e31e4a861de721ddc)

## Verdict: PASS WITH NITS

Scope: `git diff origin/main...fb576e301` (5 files), read against the plan `FEATURE-delete-attempt-counter.md`.

## Checked
- **Cannot block, delay or break delete or sign-out.** `trackAuthStep` returns void, wraps the call in try/catch and swallows rejections; `count()` is never awaited. `delete_done` is sent before `signOutToHome`, which leaves by in-app navigation, not a page reload.
- **No personal data in the payload.** Only `p_step` and `p_outcome: 'ok'` are sent. The user id is used only as a signed-in yes/no.
- **Counts.** A per-mount Set limits each step to once per visit. `delete_view` and `delete_blocked` are effects, tap is counted after the `enabled` guard, done only on `hidden`, unknown only on `unknown`. Nothing is sent when signed out.
- **No visible change.** The only JSX edit is an `onClick` on the existing hide link, which does not prevent navigation.
- **Tests.** They assert the exact ordered log including the sign-out, with the counter resolving, rejecting, throwing and never settling. By reading: awaiting the counter, dropping the once-only Set, or moving done after sign-out would each fail a test. No mutation was run.
- **CI at this head.** All four unit shards passed. The shard 4 log shows `trackAuthStep.contract.test.ts` ran with 13 tests passed; the live-DB gate selects it for this diff. The only red check is `gate`, whose log says the `review-passed` label is missing.

## Nits (not blocking)
1. A late `already_archived` refusal counts as `delete_blocked`, although that account is already deleted. `rate_limited` counts there too. Read "blocked" as "refused for any reason".
2. `delete_unknown` and `delete_done` can both count in one visit (no answer, then a retry that works). Do not add them up as separate people.
3. A `failed` answer has no step of its own, so it shows only as a tap with no result. This matches the plan.
4. The PR description still holds the TO FILL stub, per the handover file.

## Not verified
- No tests run locally (no installed packages in the main clone or this worktree); test results are from CI.
- No build or bundle-budget check appears in this PR's check list, and the handover says budgets are unproven.
- No real count row: the step names wait on admin PR #3917.
