Branch: claude/hunt-kind-keep-2
Size: 3 files, 200 lines
Brief-version: 2

# Fix review findings on PR 3706 (kind change keeps what was typed)

Continue the existing branch at 92e5336fc. Keep the PR. Review verdict was BLOCK.

## What main lacks
- extends: going back to one date adds a new date row and then cancels the old one, which can never be chosen again -- grep: makeOneDate in src/modules/organiser/p3/new/useCreateSave.ts

## Files
- `src/modules/organiser/p3/new/useCreateSave.ts`
- `src/modules/organiser/p3/new/__tests__/kindKeep.test.tsx`
- `src/modules/organiser/p3/new/CreateStepsV2.tsx` (only for finding 2)

## What to build
1. (Blocking) `makeOneDate` must never cancel a date the person can choose again. Path: one night on 5 Dec saved as a draft; change to weekly and move the first date to 12 Dec; change back to one night. Today 12 Dec is added and the collapse cancels 5 Dec. Setting the date back to 5 Dec then saves with no error on 12 Dec, because the server's `_ensure_first_date_occurrence_p5_v1` finds the cancelled row and reports it present, and `series.add_date` does nothing on a conflict. Fix: MOVE an existing scheduled row onto the first date (`occurrence.move_date`, as `moveOldDate` does) instead of adding one, then collapse. If a cancelled row already sits on the target date, bring it back with `occurrence.restore` (check in the admin SQL what it allows) before collapsing. This also applies to dates cancelled by an earlier collapse: choosing such a date again must end with that date scheduled, or show a plain error. It must never save quietly on another date.
2. Back on step 1 while an earlier sync is still in flight leaves the kind tiles enabled: disable them until it has finished.
3. Give the test's fake server real row behaviour (a one-off upsert does not replace other rows; a cancelled row stays; add_date does nothing on a conflict). Add the sequence in point 1 and see it fail on 92e5336fc before the fix.

## Six situations
- Signed out: the create flow needs sign-in; unchanged.
- No signal: a failed command keeps the draft and what was typed; Save can be tapped again.
- Reload or Back: a half-done move is finished on the next save, never repeated.
- Second save: saving twice sends nothing new.
- Account type: organisers only; unchanged.
- Off or not loaded: a failed workspace read throws the plain save error, nothing is cancelled.

## Checklist
Done when:
- `npm run test:unit`, lint and typecheck pass.
- PR body keeps "## Verified on real data" and "## Phone QA" filled.
- Never merge, approve or deploy.
