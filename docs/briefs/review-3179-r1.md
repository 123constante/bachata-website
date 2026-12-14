Branch: claude/review-3179-r1
Size: 1 file, 150 lines
Brief-version: 2
Design: none (review)

# Deep review of PR bachata-website#3179: remove an added date, cancel-only notes (delete path)

Head to review: 295a7e9d7b100172269a19e35ea992732fab7784 (branch claude/extra-date-s4b-remove).
Build brief: `git fetch origin brief/extra-date-s4` then `git show FETCH_HEAD:docs/briefs/extra-date-s4b-remove.md`. Frozen spec: `docs/design/extra-date/` on that branch (frames 05-11).
Handover: `docs/briefs/HANDOVER-extra-date-s4b-remove.md` on the PR branch. Flag `organiserExtraDate` is off.
Server side (live on prod, admin migration 20270325100000): command `series.remove_date`, payload `{occurrence_id, remove_extra: true}`; refusals `permission_denied`, `past_date`, `has_bookings`. It deletes the date outright.

## What main lacks
- changes: `src/modules/organiser/p3/v2/RemoveExtra.tsx` remove control and notes -- grep: remove_extra

## Check (adversarial: this deletes a date)
- Only a hand-added date that is today or later can ever be sent; never a repeat-rule date; never the wrong night after switching nights, refetch or double tap.
- No path deletes on one accidental tap; no undo is offered that cannot undo.
- Every refusal and network error: plain words, nothing shown as removed when it was not; a replayed command after a lost answer.
- Which night the screen shows after removal; last coming date removed; cancelled extra date.
- Counts in the notes (tickets sold, going, guest list) come from the right date and are never stale or invented.
- With the flag off every screen is exactly as on main.
- Why `events/__tests__/moveNotRemove.matrix.test.ts` changed: it must not weaken the guard.
- Sizes and text against the spec json. Run the branch tests and `npx tsc --noEmit -p tsconfig.app.json` on the branch files.
- PR #3178 also edits `p3/v2/EditorV2.tsx`: note any clash risk.

## Files
docs/review/3179-r1.md

## Output
docs/review/3179-r1.md on branch claude/review-3179-r1, first line `Reviewed head 295a7e9d7b100172269a19e35ea992732fab7784.`, then headings `## Verdict: PASS` or `## Verdict: BLOCK`, `## Hard-tier: PASS` or `## Hard-tier: FAIL`, `## Findings` (blocking first, then nits, each with file:line and a failing case), `## Verified`, `## Not verified`. Change no code. Never merge or approve.
