# BRIEF bloat job 1, PR C: remove 3 unused packages and 2 switches that nothing reads

Size: 3 files, 120 lines.
Branch: `claude/bloat-job1-c-leftovers`. ONE PR, ONE pass, removals only.
No screen, flow, copy, money or database change, so this work has no design step. Owner approval: tap "Build this: Pro", 2026-12-10 (slice A = PRs A, B, C; A and B are merged as #2991 and #2989).

Never run `gh api` in this repo (it waits on a permission prompt for ever). Read this brief with:
`git fetch origin brief/bloat-job1-c-leftovers && git show FETCH_HEAD:docs/briefs/BRIEF-bloat-job1-c-leftovers.md`.

## What this is
PR B (#2989) deleted `src/components/ui/checkbox.tsx`, `progress.tsx` and `slider.tsx`, the only users of three packages, and the old Teacher/DJ and Vendor dashboards, the only readers of two switches. What is left over goes now.

Every line number below is a CLAIM made at origin/main 5214985e3. Re-read each file before you edit it.

## Do-not-start checks
1. `git grep -n -E "react-checkbox|react-progress|react-slider" -- . ':!package-lock.json'` must show ONLY the three `package.json` dependency lines (145, 155, 160). Any other hit (a source import, `vite.config.ts`, a script) = that package is NOT unused: leave it in, say so in the first line of the PR body.
2. `git grep -n -i -E "dashboardLookTeacherDj|DASHBOARD_LOOK_TEACHER_DJ|vendorEventsTeamTilesRemoved|VENDOR_EVENTS_TEAM_TILES_REMOVED"` must show ONLY `src/lib/featureFlags.ts` lines 187, 366 and 367. Any other hit = that switch still has a reader: leave it in, say so in the first line of the PR body.

## The change
1. `package.json`: remove the dependency lines `@radix-ui/react-checkbox`, `@radix-ui/react-progress`, `@radix-ui/react-slider`. Nothing else in the file changes.
2. `package-lock.json`: regenerate with `npm install --package-lock-only --ignore-scripts` (same npm major as the lockfile was written with; read `.nvmrc` and `packageManager`/`engines` first). The lockfile diff must be removals only: the three packages and any transitive package that only they used. If the diff ADDS or UPGRADES anything else, stop, `git checkout package-lock.json`, and remove the three `node_modules/@radix-ui/react-...` entries (and their lines in the root `packages[""].dependencies`) by hand instead; then `npm ci --ignore-scripts` must succeed.
3. `src/lib/featureFlags.ts`:
   - remove line 187 (`dashboardLookTeacherDj: ...`) and its comment line 186 ("Teacher and DJ dashboards new white look ...");
   - remove line 367 (`vendorEventsTeamTilesRemoved: ...`) and its comment lines 364-366 ("Vendor dashboard: the Linked Events and Team tiles ...").
   Leave every other line, including the comment at line 188, exactly as it is. This file is over 2 KB: follow the repo's file-write rule (`scripts/safe-edit.py`; the pre-write hook prints the exact command).

## Hard limits
- Do NOT touch `vite.config.ts`, `perf-budgets.json`, any `.github/` file, any `docs/**` file, any `CLAUDE.md`, any other dependency or its version.
- No new file. No `.skip`, no `.only`. Never run a guard with `--write` or `--update`.
- A count pinned in a test that changes because a switch is gone: set the new count and say why in the PR body. Any other red = put that part back and say so; never widen the PR.

## Checks: baseline first
Before the first edit, on `origin/main`, run and save: `npm run typecheck` (error count; never a bare `npx tsc --noEmit`), `npm run test:unit` (failed count), `npm run lint` (FAIL lines), `npm run build` (and built JS and CSS sizes).
At your head the PR passes when: `npm ci --ignore-scripts` succeeds from the new lockfile; typecheck count is the SAME; unit shows no failed test the base did not show; lint shows no FAIL line the base did not show; build passes and no chunk grew (the three packages were already out of the bundle; say the before and after sizes).

## Pushes
`package.json` and the lockfile are on the live-database-sweep path list, so keep pushes few: push the work commit once it is coherent and the quick checks pass (early checkpoint), run the long checks in the foreground, then ONE final push with the done signal. Never end your turn with a command running in the background.

## PR body (put the full text in the final commit message body; the bot opens the PR, the orchestrator pastes it)
Follow the headings of `.github/pull_request_template.md`. Include: the three packages and both grep results; the lockfile diff summary (packages removed, proof that nothing was added or upgraded); the two switches with their lines; base and head numbers for typecheck, unit, lint, build sizes; `## Verified on real data`: "No data read or written: unused packages and unread switches removed."; under Phone QA only "No screen changes: removals only"; an honest "Not verified". Note for the reader: dependabot #2551 touches the same two package files and rebases itself after this merges.
Label: look-only (no visible change).

## Done
The three packages are gone from `package.json` and the lockfile, the two switches are gone from `featureFlags.ts`, both greps above print nothing outside history docs, checks equal to or better than the base, on `claude/bloat-job1-c-leftovers` against `main`.
