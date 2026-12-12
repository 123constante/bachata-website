# My events drafts: review fixes for PR #3057

Size: 4 files, 40 lines
Repo 123constante/bachata-website. Continue on branch `claude/my-events-drafts` (PR #3057 exists; open no new PR). Flag `organiserMatchDrafts` stays off.
Original brief: `docs/briefs/my-events-drafts.md` on branch `brief/my-events-drafts`. Review: `docs/review/3057-r1.md` on branch `claude/review-3057-r1`.
Read briefs with `git fetch origin <branch> && git show FETCH_HEAD:<path>`. Never run `gh api`.

## Files (only these, under src/modules/organiser/p3/r4/)
`DeleteDraftSheet.tsx`, `R4EventsMatch.tsx`, `r4EventsMatch.css`, `__tests__/matchDrafts.flag.test.tsx`.

## Fix (all in the new look only; flag off stays byte-identical in output)
1. `Yes, delete it` and `Keep it` touch (0px): the wrapper `[data-testid="r4-delete-sheet"]` is a plain block, so the sheet's flex gap skips its children. Make that wrapper a flex column with `gap: 10px` under `.r4me.r4me-dlook`. The failure message must get the same gap.
2. The plain list sits under the fixed `.r4me-foot`: add a bottom spacer of the foot's height on the plain face so the last row and its `Delete this draft` scroll clear.
3. `Close` in the new sheet: `text-decoration: none`.
4. Sheet padding: keep p3's `env(safe-area-inset-bottom)` term in the bottom padding (16px plus the inset).
5. Test: the delete test asserts the rpc was called for draft `d1` and the row left is `d2`.

Update the PR body only where these change it.
