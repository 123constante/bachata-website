# BRIEF: Inspector PR 2b (review nits on the walk runner, tooling only)

Repo: Website. Branch: claude/inspector-pr2b. One PR. No switch.
Size: 3 files, 200 lines max.
Read this brief with `git fetch origin <brief-branch> && git show FETCH_HEAD:docs/briefs/BRIEF-inspector-pr2b.md`. NEVER run `gh api`.

## Why
Review of website#2767 (merged) left four nits in the Inspector runner. All are safety hardening of test tooling.

## Change
1. `tests/e2e/inspect/lib/steps.ts`:
   a. `assertGotoPath` must also reject any control character (code < 0x20 or 0x7f), any whitespace, and a path whose first segment is followed by `/evil.com`-style host tricks: reject if the path contains `@`, `%2f`, `%5c` (case-insensitive) or `..` segments. Plain paths like `/organiser/events?x=1#a` still pass.
   b. Widen DESTRUCTIVE: `cancel\s+(event|order|ticket|booking)` (any whitespace), plus `void`, `deactivate`, `disconnect`.
2. `tests/e2e/inspect/inspect.spec.ts`: block Stripe with `page.context().route(/stripe\.com/, r => r.abort())` instead of `page.route`, so popups and iframes are covered too.
3. `tests/client/inspectSteps.test.ts`: add cases: goto with a tab, a newline, `@`, `%2F`, `..` is rejected and a normal path with query passes; `cancel   event` and `Cancel order` are refused by `assertNotDestructive`; a `tap` step with `row: 'real name'` makes `parseSteps` throw, and `runStep`/`locate` on a non-WALK row throws (use a minimal fake page object, no browser). Run against the unfixed code first (the new cases must fail) and say so in the PR body.

## Do NOT touch
`tests/e2e/live/*`, `playwright*.config.ts`, any `src/` file, `.github/workflows`, `scripts/check-*.mjs`, `package.json`.

## Rules
Same as PR 2a: safe-edit/safe-write for files over 2 KB, `npm run test:unit` for the file, `npm run lint`, `npm run pre-ship`, PR body from template with an honest NOT VERIFIED (not run on the Dell). Do not merge.
