# BRIEF dancer-restore W2b fix 2: red dancer-area-isolation check

Size: 1 file, 2 lines. Branch: claude/dancer-restore-w2b (PR website#3241, exists; add a commit, no new PR, no rebase).

## Fix
`src/modules/person-page/restore/JoinBox.tsx` imports `joinHref` from `@/modules/dancer-app/public-page/model`, and that module may only be imported by seam files (CI rule c). Import `buildSignInHref` from `@/lib/authRouting` and use `buildSignInHref(pathname, 'signup')` in place of `joinHref(pathname)`. Same link, same behaviour. Do not edit the isolation allow-list.

## Rules
- Never run `gh api`. Never merge. Run `npm run check:dancer-area-isolation`, `npx vitest run src/modules/person-page`, `npm run typecheck`, `node scripts/check-knip.mjs`.

## Inventory first
Before changing: list every import of `dancer-app` under `src/modules/person-page/` (file:line) and end with a coverage count. Put it in your final report; do not commit a file.

Design: none (db/docs/ci)
