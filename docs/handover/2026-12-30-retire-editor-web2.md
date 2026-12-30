# Handover: retire old editor, website 2 (PR #3924)

Branch `claude/retire-editor-web2`, ticket dt_41837b53c552. Code complete.

tsc run on 04a2427 (tsconfig.app.json): 0 errors in branch files. Note: `npx tsc --noEmit -p .` checks nothing in this repo (the root config lists no files).

## Done
Everything in the brief except the points under "What is not wired" in the PR body.

## Left
1. **PR #3924 still has its old title and body.** `gh pr edit` is refused in the cloud session and the job forbids `gh api`. Title: "Editor: admin adds a teacher or DJ by name, and receives a pasted flyer". Body: `docs/handover/2026-12-30-retire-editor-web2-pr-body.md`. Add the preview address to it. The body checks in CI stay red until this is done.
2. CI results per job were not read, for the same reason.
3. `check:bundle-budget`, `check:first-load-requests` and `check:lazy-route-css` are red in the sandbox. Not compared with main: look at them in CI first.
4. Try once for real: add a person by name on a draft, and send a flyer from the admin app.
5. Decide whether draft courses and new courses or festivals should take a pasted flyer too.
6. The `/code-review` round CLAUDE.md asks for on screens with saves was not run (context limit).
