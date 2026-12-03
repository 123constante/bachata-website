# Brief: fix by-shape snapshots for PR 2799 (thin dancer noindex)

Owner "build this" 2026-12-03 (SEO round 1, same branch claude/seo-thin-dancers-robots, same PR #2799). Non-visual, no flag.
Read this brief with `git fetch origin brief/seo-thin-dancers-robots && git show FETCH_HEAD:docs/briefs/BRIEF-seo-thin-dancers-snapshot-fix.md`. NEVER run `gh api`.

Size: 2 files, 40 lines (tests/regression/today/dancerRoute.today.test.ts and its __snapshots__/dancerRoute.today.test.ts.snap)

## Problem
Independent review: PR #2799 makes a dancer with no avatar_url render robots `noindex,nofollow`. The by-shape snapshots in `tests/regression/today/__snapshots__/dancerRoute.today.test.ts.snap` still pin `"robots": null` for the no-photo fixtures in `dancerRoute.today.test.ts` lines 37-48: `name + city only` (bea), `admin-made, unclaimed, photoless` (dani), `names RPC returns no row` (gus). Those snapshots fail.

## Change
1. Run `npx vitest run tests/regression/today/dancerRoute.today.test.ts`. Check that exactly those three shapes differ, and that the only difference is `"robots": null` becoming the noindex value. Anything else differing: stop and say so in the PR comment.
2. Update the snapshots (`-u`) for that file only. The change is intended.
3. In the same test file near line 131 (the "named one is indexable" assertion) add a case: a named dancer with no avatar is noindex; the ana-lopez (has avatar) assertion stays.
4. No source change. Run `npm run test:unit` for the file; list what ran in a PR comment (NOT in `gh api`; use `git`/PR tooling the brief for the original round allowed).

## Not in scope
Everything else in #2799.
