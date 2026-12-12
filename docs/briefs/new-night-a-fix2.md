# New event page part A: typecheck fix for PR #3055

Size: 1 file, 2 lines
Repo 123constante/bachata-website. Continue on branch `claude/new-night-a` (PR #3055 exists; open no new PR). Flag `organiserMatchCreate` stays off.
Read this brief with git fetch and git show. Never run `gh api`.

## Fix
`src/modules/organiser/p3/new/NewNightPage.tsx` around line 71: the typecheck reports 4 errors because `{refused && (` does not narrow `save.early`.
Change it to `{save.early.s === 'refused' && (`. Change nothing else. Keep `refused` if it is used elsewhere.
Run `npx tsc --noEmit -p tsconfig.app.json` (or the repo's typecheck script) and confirm NewNightPage.tsx has no errors.
