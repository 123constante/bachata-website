# Brief: extra date S4b FIX (flag organiserExtraDate, off)
Brief-version: 1
Branch: claude/extra-date-s4b-remove (PR #3179 is open; push to the SAME branch, head 295a7e9d7. Do not open a second PR.)
Lane: careful, Sonnet. Repo 123constante/bachata-website.
Size: 4 files, 90 lines
Design: docs/design/extra-date frames 05 to 09 (frozen).

Never run `gh api`. Review to read first: docs/review/3179-r1.md on branch claude/review-3179-r1 (B1, N1, N3).

## What main lacks
- extends: `src/modules/organiser/p3/v2/RemoveExtra.tsx` (PR branch) -- grep: refusalText
- extends: `src/modules/organiser/p3/v2/EditorV2.tsx` (PR branch) -- grep: coming.find

## Files
- src/modules/organiser/p3/v2/RemoveExtra.tsx
- src/modules/organiser/p3/v2/EditorV2.tsx
- src/modules/organiser/p3/v2/__tests__/removeExtra.test.tsx
- docs/briefs/extra-date-s4b-fix.handover.md

## Fix
1. B1. `refusalText` receives the FRIENDLY text from `commandErrorMessage` (shared/selfServeErrors.ts), not the server code. Show that text as it is: the has_bookings and past-date sentences already there are right. A network failure shows `OFFLINE_SAVE_MESSAGE`, which does not claim nothing changed. Keep "That did not work. Nothing has changed." only for an empty error or an unmapped refusal where the server clearly answered. Remove the dead code-matching lines. One source of copy, no second mapping.
   Tests must run the real chain: `commandErrorMessage({message, code})` output through the sheet for has_bookings, past_date, a network failure and an unknown error. First run them against the current head and see them fail.
2. N1. After a removal the night shown is the next coming date AFTER the removed one (coming 8, 15, 18 Dec; remove 15: show 18). If it was the last coming date, show the last coming date left. Flag off must behave exactly as main.
3. N3. Phone Back while a removal is sending does not close the sheet.

## Done
removeExtra tests pass, the p3/v2 tests pass, tsc (tsconfig.app.json) has 0 errors in branch files, pushed to claude/extra-date-s4b-remove, handover written.
