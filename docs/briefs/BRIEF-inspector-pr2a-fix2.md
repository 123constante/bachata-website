# BRIEF: Inspector PR 2a fix round 2 (push onto existing PR website#2768)

Repo: Website. Branch: claude/inspector-pr2a (ALREADY EXISTS, open PR #2768, head 6da5273: check it out, commit on top, push; no new PR).
Size: 2 files, 40 lines max.
Read this brief with `git fetch origin brief/inspector-pr2a-fix2 && git show FETCH_HEAD:docs/briefs/BRIEF-inspector-pr2a-fix2.md`. NEVER run `gh api`.

## Why
Re-review FAIL: in `scripts/inspect-report.mjs` `build()` keeps notes from run 1 only. Run 1 note "x: 3/3", run 2 note "x: 1/3" (same path): the 1/3 note vanishes and no "Typed input lost" line prints.

## Change
1. `build()`: in the run-2 loop, also add notes whose key run 1 lacks (they are not confirmed/maybe findings; just append to `notes`, then sort notes by impact rank as today). Notes present in both runs stay one entry.
2. `tests/client/inspectReport.test.ts`: add a case for exactly the example above (1/3 only in run 2 => in `notes`, blocks-sale, markdown has "Typed input lost"). Run it against the script WITHOUT the fix first (must fail).

## Do NOT touch
Everything else.

## Rules
`npm ci --ignore-scripts` if no node_modules, then RUN `npx vitest run tests/client/inspectReport.test.ts` (the whole file must pass; report the count) and `npm run lint`. Comment on PR #2768 with what changed (`gh pr comment`). Do not merge.
