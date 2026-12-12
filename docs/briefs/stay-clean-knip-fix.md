# Fix: Knip guard misses unused exports under scripts/ (PR 3088)

Repo `123constante/bachata-website`. Branch `claude/stay-clean-knip` (existing, PR 3088, head 1f34d9f). Push to it; open no new PR.
Size: 4 files, 200 lines (the generated baseline does not count towards lines)
Design: none, no screen changes.

Read this brief with `git fetch origin brief/stay-clean-knip-fix && git show FETCH_HEAD:docs/briefs/stay-clean-knip-fix.md`.
Read the review: `git fetch origin claude/review-3088-r1 && git show FETCH_HEAD:docs/review/3088-r1.md`. Never run `gh api`.

## Fix (blocking)
`knip.json` makes `scripts/**` an entry glob, so Knip never reports unused exports there. Only files that something really runs (package.json scripts, workflows, hooks, Vercel config, tests) may be entries; `scripts/lib`, `scripts/hooks` helpers and other imported modules must be ordinary project files. Then `--update` the baseline and state the new count per kind.
Do the same check on the other wide globs (`bin/**`, `api/**`, `tests/**`): keep one only if every file in it really is an entry.
No file that is really run may show up as an unused file: check each new `files` finding by hand and fix the config.

## Also
- `scripts/check-knip.mjs` cannot start on Windows (`npx` not found). Make it run on Windows and Linux.
- `docs/ci-guard-notes.md`: say plainly what is not covered (exports in entry files; `src` used only by tests counts as used).

## Done
- Proof in the PR body: a throwaway unused export in `scripts/lib/`, in `scripts/hooks/` and in `src/` each fails the check; removed, it passes.
- Self-test, `check:script-conventions`, `prove:entry-point` and `check:workflow-artifact-policy` green.
- Do not delete or edit other source files; no `package.json` or lockfile change.
