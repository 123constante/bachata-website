# BRIEF bloat job 1, PR A: delete 2 dead dancer-app files

Size: 3 files, 60 lines.
Branch: `claude/bloat-job1-a-dancer`. One PR. Removals only. No screen, flow, copy, money or database change, so this work has no design step.
Owner tapped "Build this: Pro" on 2026-12-10 (plan: delete 42 files that nothing in the running site imports, in three PRs). This is the first and smallest of the three.

Never run `gh api` in this repo (it waits on a permission prompt for ever). Read this brief with `git fetch origin brief/bloat-job1-a-dancer && git show FETCH_HEAD:docs/briefs/BRIEF-bloat-job1-a-dancer.md`.

## Why this PR is on its own
`scripts/check-dancer-area-isolation.mjs` (lines 193-213) fails any PR that changes a file under `src/modules/dancer-app/` together with other source files. So this PR touches ONLY the three files below. Nothing else, not even a tidy-up.

## Do-not-start check
Both of these must be true on `origin/main`. If not, STOP and say so in one line; do not improvise.
1. `git grep -n "lineupPeople" -- src tests scripts` shows only `src/modules/dancer-app/api/lineupPeople.ts` itself and `src/modules/dancer-app/__tests__/homeFixPass.test.tsx`.
2. `git grep -n "homeCopy" -- src tests scripts` shows only `src/modules/dancer-app/screens/home/homeCopy.ts` itself and the string `'homeCopy.ts'` in `homeFixPass.test.tsx`.
A new importer anywhere else means the file is no longer dead: leave that file alone and report it.

## The change
1. Delete `src/modules/dancer-app/api/lineupPeople.ts`.
2. Delete `src/modules/dancer-app/screens/home/homeCopy.ts`.
3. Edit `src/modules/dancer-app/__tests__/homeFixPass.test.tsx` (line numbers are from commit 1b7b3dcee; re-read the file first):
   - remove the import `import { parseLineupPeople } from '../api/lineupPeople'` (about line 34);
   - remove the whole `describe` block "N3: de-duplication" (about lines 75-81): its only subject is the deleted parser;
   - in the "N5: no raw hex in the Home screen files" block, remove the element `'homeCopy.ts'` from the `it.each` list (about line 84). The other four files in that list stay, so the no-raw-hex rule stays tested.
   - Keep S4a, S9 and N5. Mock scaffolding that only the removed block used may be removed if, and only if, the remaining tests still pass without it and the linter does not need it; when unsure, leave it.

## Rules
- No assert on live code is weakened, skipped or deleted. No `.skip`, no `.only`, no snapshot update.
- Do not touch `scripts/dancer-area-isolation-allowlist.json` or any file outside `src/modules/dancer-app/`.
- Use `git rm` for the deletes. Do not use `scripts/safe-write.py` for a delete.

## Checks (run each, paste the last lines in the PR body)
- `node scripts/check-dancer-area-isolation.mjs` (must pass for this diff).
- `npx tsc --noEmit -p .`: run it once on `origin/main` first and write down the error count; the count at the PR head must be the SAME number (the repo baseline is not always zero).
- `npm run test:unit -- src/modules/dancer-app` : 0 failed.
- `npm run build`: passes.

## PR body
Fill `.github/pull_request_template.md` in place. Name both deleted files with the proof (the two grep results above), the test verdict (which block went and why, which stayed), and the tsc counts before and after. Under "Verified on real data" write: "No data read or written: removals of files with no importer." Under "Not verified" say honestly what you did not run. Label: look-only (no visible change).

## Done
The three files are changed as above and nothing else; the four checks are green or equal to the base; the PR is open against `main` from `claude/bloat-job1-a-dancer`. Push early; one pass; do not wait for a review.
