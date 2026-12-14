# WEBSITE: extra date, two review nits (flag organiserExtraDate, off)

Read this brief with git only. Never run `gh api` (it hangs on a permission prompt).

Size: 3 files, 20 lines.

Branch: `claude/extra-date-nits` from `origin/main` (main must contain #3194).

## Change
1. `src/modules/organiser/shared/addDate.ts`, `addDateProblem`: the session-changes line must also catch these server refusals:
   - `invalid_payload: the programme of this date would span more than 20 hours`
   - `permission_denied: session N carries a key ...`
   - `permission_denied: session N type is admin-only ...`
2. `src/modules/organiser/shared/__tests__/addDate.test.ts`: add those three to the programme refusal table. Run them against the old code first: they must fail.
3. `src/modules/organiser/tickets/__tests__/typeKind.test.ts`: the real course kind is `'course'`, not `'course_pass'`.

Do not remove any other match. No other change.

## Done
vitest on `shared` and `tickets` passes, `tsc --noEmit` clean, `npm run check:mojibake` clean. Write `docs/briefs/extra-date-nits.handover.md` (max 10 lines).
