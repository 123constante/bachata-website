Branch: claude/teacher-r2-draw
Fix-of: #3876
Size: 10 files, 250 lines
Brief-version: 2

# Teacher journey release 2: fix batch (review BLOCK + walk + red CI)

Push to `claude/teacher-r2-draw` (head 4bcfd1965). PR #3876 already exists. Never run `gh api`.
The original brief is `docs/briefs/teacher-r2.md` on branch `brief/teacher-r2-draw`; its rules still hold.

## Fix (check each in code first)
1. HIGH `src/modules/areas/home/useAddArea.tsx` `done()` calls `navigate()` directly, so unsaved typing on `/app/me/edit` is lost
   (Switch, Add "I teach" or "I DJ", Yes). The dancer shell only catches `a[href]` taps (`DancerAppShell.tsx` about line 159).
   Run the dancer leave guard (`shell/leaveGuard.tsx`) before the ask sheet or before navigating. Test with a dirty EditScreen.
2. HIGH Seen on a phone walk: on `/account/t` "Teacher area" spills out of the Switch pill. `.th-pill` computed padding is 0px,
   expected `0 12px 0 5px` (`areas/shared/look/teacherArea.css` line 316). Likely cause, not proven: `RoleAreaFrame.tsx` lines 8-10
   import `dancer.css`, `dancer-color.css`, `gigPoster.css`, which override the `:where(.th)` rule. CI test
   `tests/client/dancerAppTheme.test.ts` ("the sheet is imported by the shell only") fails on the same imports: keep that rule,
   do not loosen the test. Check the DJ bar and other `.th` buttons too.
3. MEDIUM `SwitchSheetV2.tsx` about line 48: show the error card only when `roles.data === undefined` (today a failed refetch hides
   every row). Restore the removed "roles loading or failed keeps the dancer card" test cases.
4. MEDIUM `SwitchSheetV2.tsx` about line 49 and `YourAreasPage.tsx` about line 41: no signal and nothing cached shows a skeleton for
   ever. Treat paused with no data as failed; do not wait on paused progress.
5. LOW `YourAreasPage.tsx` about line 60: the signed-out card promises return but goes to bare `/auth`. Sign out first, as
   `useRoleDetailsForm.signIn` does.
6. LOW `teacherArea.css`: `@media (max-width:340px) .da-type-label !important` leaks to onboarding. Scope it to `.da-header .da-type-label`.
7. LOW The hint sits at about y=98.5; `prototype/teacher-home/spec/bar-teacher.md` says 104. Use about 57.5px top and measure.

## Red CI on 4bcfd1965 (all must go green)
- `src/modules/teacher-way-in/__tests__/waysIn.matrix.test.ts` "no caller skips this table": add the new `openJourney` caller to the table.
- `tests/client/dancerAppChrome.test.tsx` "/account/areas: header, bottom nav, footer and both spacers": the drawing removes the global
  header and its spacer there (brief item 5). Update that expectation only.
- `tests/client/dancerAppTheme.test.ts`: see fix 2.

## What main lacks
- changed: Add from the Switch sheet respects the leave guard -- grep: useAddArea in src/modules/areas/home/useAddArea.tsx

## Done when
- Each fix has a test that fails on 4bcfd1965 where a test can show it.
- `npm run test:unit`, lint, typecheck and every CI step that applies to the PR pass before the last push.
- PR body "Verified on real data" block stays honest.
- Last commit message ends with the `[worker-done <your ticket>]` marker.
