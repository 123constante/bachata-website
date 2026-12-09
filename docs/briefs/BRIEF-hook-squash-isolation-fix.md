# BRIEF: fix PR #1789 push-or-block squash-copy allow path (review FAIL)

Repo: Website (123constante/bachata-website). Branch: `claude/hook-squash-isolation` (existing PR #1789, head 6ff5c63d). Push to that same branch. Max 5 files / 400 lines.
Size: 3 files, 90 lines
First: `git fetch origin main` and rebase the branch onto origin/main (it is 712 commits behind; GitHub says clean). Keep the 3 files already touched: scripts/hooks/push-or-block.mjs, scripts/pre-ship.mjs, tests/pushOrBlockHook.test.ts.

## What the independent review found (all at scripts/hooks/push-or-block.mjs, the squash-merged stale copy allow path, around lines 41-45)
1. Non-ASCII filenames leak: `git log --name-only` prints quoted paths ("caf\303\251.txt"), pathspec matches nothing, `git diff --quiet` returns 0, hook allows an unpushed new file. Fix: `-c core.quotePath=false` or `-z`, and `--literal-pathspecs` on the diff.
2. Renames leak: rename detection lists only the new name; an unpushed `git mv a.txt c.txt` (c.txt identical on main, a.txt still on main) is allowed, so the deletion is never pushed. Fix: `--no-renames`.
3. Root cause: an empty pathspec match counts as "identical". Fail closed: if any listed path matches nothing on main side, or the list is empty, treat as NOT identical (block) .
4. An unpushed empty commit is now allowed (old hook blocked). Workers put the `[worker-done <ticket>]` marker in the final commit subject, so an empty marker commit must still be forced to push: return false (block) for it.
5. Tests (tests/pushOrBlockHook.test.ts) must add cases that fail on the unfixed code: non-ASCII filename, rename, deletion, empty commit. Keep the existing allow and block cases.
6. Nits: the comment "three git calls at most; 3 x 20s inside 90s" is wrong (up to six, 120s vs the 90s hook timeout in .claude/settings.json:229): either cut the calls so the budget holds or fix the comment truthfully. scripts/pre-ship.mjs comment names `dancer-area-isolation.yml` which does not exist: the guard is job `dancer-area-isolation` in .github/workflows/unit-tests.yml.
Do NOT change any other behaviour. Allowed: a genuinely squash-merged stale copy (every listed path identical on main) still passes.

## Done when
- New tests fail on the old hook and pass on the fix; `npx vitest run tests/pushOrBlockHook.test.ts` and `npm run check:dancer-area-isolation` pass.
- PR #1789 body "Verified on real data" section updated honestly (this is a script change, no screens; Phone QA: not applicable).
- Commit subject ends with `[worker-done <ticket>]`. Push to the branch. Do not merge.
