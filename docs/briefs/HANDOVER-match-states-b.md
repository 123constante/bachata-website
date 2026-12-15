# Handover: match-states-b (Home, My events, New event states kit)

Branch `claude/match-states-b`. Flag `organiserMatchStates` (off everywhere; not enabled).

## Done
- R4Home.tsx: loading return uses KitLoading (form) when organiserMatchStates + organiserHomeV2 + organiserMatchHome.
- R4HomeMatch.tsx: stripe-pending skeleton -> KitLoading (form, refetch); error with no rows -> KitScreen + StateBlock error.
- R4EventsMatch.tsx: loading -> RemovedToast + KitLoading (list); new error-with-no-rows -> KitScreen + StateBlock error.
- CreateFlow.tsx: useNavigate at top; pending -> KitLoading (form) with My events back; no data -> KitScreen + StateBlock error.
- New tests: src/modules/organiser/p3/r4/__tests__/matchStates.partB.flag.test.tsx (11 tests; the 7 flag-on tests fail on the unchanged code, pass with the change).
- Flag off keeps every return unchanged (the kit branch is a new line placed before each old return).

## Left / needs owner
- PR NOT opened: this worker may not run `gh api` / `gh pr`, and the GitHub MCP was refused by the proxy. Open the PR from `claude/match-states-b` with the body below.
- Browser walk at 390x844 not done.

## PR body (paste)
## Verified on real data
- Shapes surveyed: none read from prod (look-only change, no data call); states covered by test: loading, slow signal (6 s), error with no rows, for Home, My events, New event.
- Checks run: matchStates.partB.flag.test.tsx 11/11 (7 flag-on fail on unchanged code first); npx tsc --noEmit: 0 errors; npm run check:mojibake: clean; vitest p3/r4 + p3/new: 77 files, 2677 tests pass.
- NOT verified: prod-shaped data shapes, full CI job table, Vercel preview, flag-on in a browser.
## Phone QA
- Sizes checked: 390x844 not walked.
- Walked: nothing in a browser.
- Not verified: all three screens' kit states on a phone-size viewport.

Coverage: 0 new fields, 1 new state (slow signal line), 0 GAP
