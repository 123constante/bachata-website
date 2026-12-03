# BRIEF: Inspector PR 1 review fixes (round 1)

Repo: Website. Branch: claude/inspector-pr1 (existing, PR #2767, head 13fbbaf70). Start from it: `git fetch origin claude/inspector-pr1 && git checkout claude/inspector-pr1`. Push new commits on the SAME branch; do NOT open a new PR. Do not merge.
Read this brief with `git fetch origin brief/inspector-pr1-fix && git show FETCH_HEAD:docs/briefs/BRIEF-inspector-pr1-fix.md`. NEVER run `gh api`.
Size: 5 files, 300 lines max (playwright.config.ts, check-e2e-spec-coverage script if needed, walkGuard.ts, steps.ts, inspectSteps.test.ts). Tooling only, no src/ change, no switch.

An independent review FAILED PR 1. Fix exactly these:

1. `playwright.config.ts` (~line 59): `testIgnore` is only `**/live/**`, so `test:e2e:all` picks up `tests/e2e/inspect/inspect.spec.ts`. Add `**/inspect/**`. Keep the explicit `test:e2e` list unchanged. Also fix the RED `check:e2e-spec-coverage` for `inspect.spec.ts` (read `scripts/check-e2e-spec-coverage.mjs` and how `tests/e2e/live` is exempted; add the same exemption for `tests/e2e/inspect` in the way that script's own design allows; if it needs editing the script, do it minimally and say so in the PR body).
2. `tests/e2e/inspect/lib/walkGuard.ts`: `assertTestAccount` only checks `INSPECT_WALK_ACCOUNT=1`. Also require env `INSPECT_WALK_EMAIL` and refuse unless the signed-in user (read `localStorage` Supabase session in the storageState JSON at `INSPECT_STATE`, key matching `sb-*-auth-token`, field `user.email`) equals it. Unit-test: missing email, mismatching email, matching email.
3. `tests/e2e/inspect/lib/steps.ts`: remove `allowDestructive` entirely (no deletes in v1). Widen the destructive text to `/delete|remove|erase|cancel (event|order)|refund|archive|unpublish|clear|discard|close account/i`; a tap whose resolved element text matches ALWAYS throws, matched on the element's text AND aria-label. `parseSteps` rejects a step carrying `allowDestructive`. Unit-test the refusal (tap on "Delete event" throws; "Save" passes).
4. `steps.ts` `goto`: accept only a path starting with `/` (no scheme, no `//`); resolve against baseURL. Add `page.route(/stripe\.com/, r => r.abort())` in the spec setup. Unit-test the path check.
5. `steps.ts` `badInput` kind `empty` returns `''` and skips `assertWalkValue`: allow empty only when kind is `empty`, and record it in created.ndjson. Keep other kinds WALK-prefixed.
6. `steps.ts` `tap`/`doubleTap`: add a guard that when the step has `row` text (optional new field `{tap:'Save', row:'WALK ...'}`), the row text must start with `WALK `; parse accepts it. State in the docstring that a tap with no `row` is only safe because the account is the walk account (item 2).

## Do NOT touch
`tests/e2e/live/*`, `playwright.live.config.ts`, any `src/` file, flag files, `.github/workflows`. Revert nothing else in the PR.

## Rules
Source files over 2 KB via `scripts/safe-edit.py` / `scripts/safe-write.py`. Run new tests against the unfixed code first (they must fail) and say so in the PR body. Run `npm run test:unit` for the file, `npm run lint`, `npm run pre-ship`, and `npm run check:e2e-spec-coverage`. Update the PR body (Verified block). Honest NOT VERIFIED: not run on the Dell.
