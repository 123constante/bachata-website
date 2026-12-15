# BRIEF dancer-restore W2a fix: copy box text and CSS (review 3239-r1)

Size: 2 files, 30 lines. Branch: claude/dancer-restore-w2a (PR website#3239, exists; add a commit, no new PR, no rebase).

## Fix, in `src/modules/person-page/restore/TopRow.tsx`
1. Copy box heading is exactly "Copy this link" (SPEC and frozen mockup win over the older brief and FEATURE J2 wording). Update `restoreTopRow.test.tsx` to match.
2. Line-height 1.45 as in `docs/design/dancer-restore/SPEC.md` (box text and link).
3. Link wrapping: `overflowWrap: 'anywhere'`, not `wordBreak: 'break-all'`.
4. Copy box gets `role="status"`.
5. Add one test: the copy box goes away when `shareUrl` changes.

Review text: branch claude/review-3239-r1, docs/review/3239-r1.md.

## Rules
- Never run `gh api`. Never merge. Run `npx vitest run src/modules/person-page`, `npx tsc --noEmit`.

## Inventory first
Before changing: write INVENTORY.md content (every text, state and option of the copy box in TopRow.tsx, SPEC and mockup, file:line cited, GAPs marked) and end with a coverage count. Put it in the PR body under "## INVENTORY.md"; do not commit a file.
