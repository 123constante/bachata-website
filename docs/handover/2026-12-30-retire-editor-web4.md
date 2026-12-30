# Handover: retire old editor, website 4 (PR #3929)

Branch `claude/retire-editor-web4`, ticket dt_090fcf35d4e2. Code complete.

tsc run on dc9c200: 0 errors in branch files (`npm run typecheck`; `npx tsc --noEmit -p .` also 0, but the root config lists no files).

## Done
Everything in the brief. One `/code-review` round was run; its one finding (the sheet vanished without a word when the night was cancelled during the upload) is fixed and tested for that case.

## Left
1. **PR #3929 still has the bot's placeholder body.** `gh pr edit` is refused in the cloud session and the job forbids `gh api`. Body: `docs/handover/2026-12-30-retire-editor-web4-pr-body.md` (both body checkers exit 0 on it). Title: "Flyer pasted for one night saves on that night only". Add the preview address. The body checks in CI stay unfinished until this is done.
2. CI results per job were not read, for the same reason.
3. Try once for real: paste a flyer for one night from the admin app.

## Good to know
- A link to an unknown, past or cancelled night shows no sheet and gives no reason, as the brief asks. The admin app should only offer coming nights.
- The git hooks did not run on commit or push: they are not executable in this clone. The unit suite and guards were run by hand; results are in the PR body.
