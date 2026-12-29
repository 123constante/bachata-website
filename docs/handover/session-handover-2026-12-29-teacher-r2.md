# Handover: teacher journey release 2 (Switch button, Switch sheet, Your areas)

Branch `claude/teacher-r2-draw`, PR #3876. Build brief `docs/briefs/teacher-r2.md`, fix brief
`docs/briefs/teacher-r2-fix.md` (both on branch `brief/teacher-r2-draw`). Fix batch ticket dt_819647fa059c.

## Fix batch: done
- Add from the Switch sheet is a link to the area, so the dancer shell leave guard asks Discard before Yes / Skip.
- Teacher / DJ Switch pill padding: the cause was `.th button { padding: 0 }` outranking `:where(.th) .th-pill`.
- `RoleAreaFrame` no longer imports the dancer theme; the dancer bar loads the shell chunk, which brings it.
- Sheet and Your areas: rows stay through a failed refetch; offline with nothing cached shows Try again.
- Your areas signed-out card signs out first. 320-wide label rule scoped. Hint at the drawn place (60px live = 104 in the drawing, which has a 44px picker row).
- CI: waysIn table and AppChrome expectation updated for the new caller and the drawn header.

## Differences from the fix brief
- The old "roles loading or failed keeps the dancer card" cases are not restored as first-load cases: the drawn
  loading and error states have no rows. The test added instead: a failed refetch keeps the dancer card and all rows.
- Fix 1 runs the guard through the shell's link capture, not by reading `leaveGuard.tsx`: changing any file under
  `src/modules/dancer-app/` turns on the isolation rules for the whole PR.

## Checks
- tsc 0 errors; eslint on changed files; knip, dancer-area isolation, mojibake, build pass.
- `npm run test:unit`: 47776 passed, 18 failed. e2eSpecCoverage (1) was a temporary walk spec and passes without it.
  The other 17 are in eventViewCompat, latestEvents, occurrenceProgram, publicEventPageLineup (Supabase contracts)
  and integrityCouldNotRun; files this branch does not touch.
- `npm run lint`: 7 links fail, the same 7 fail on origin/main. `check:lazy-route-css` and `check:bundle-budget` fail on origin/main too.
- `prepush-check.mjs` does not exist.

## Open
- PR #3876 title and body are NOT updated (no `gh api`; `gh pr edit` is refused in cloud). Paste the block below.
- Not done: box-by-box comparison of the 18 spec cases, e2e smoke, real phone.

## PR body block
## Verified on real data
- Shapes surveyed: production, read-only counts: 25 accounts with organiser pages (2 with several, most 48); teacher only 107, DJ only 11, both 31, teacher switched off 12 (person_roles).
- Checks run: typecheck; unit tests (17 failures in untouched contract and integrity files); knip; dancer-area isolation; mojibake; build; lint (7 links red, same on main).
- NOT verified: screens against production data, e2e smoke, the 18 spec cases box by box.
## Phone QA
- Sizes checked: 390x844 and 320 wide, mocked data
- Walked: Your areas, Switch sheet from dancer / teacher / DJ bar, unsaved edit then Add, dancer bar with hint
- Not verified: real phone, the Do-you sheet on this head
