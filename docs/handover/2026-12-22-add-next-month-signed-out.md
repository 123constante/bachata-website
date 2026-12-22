# Handover: Add next month, signed out while saving (PR #3538)

**Done:** round 1 (sheet stays after the refusal) and round 2 (it stays through a focus re-read).

**Left to do (owner):** paste the block below over the description on PR #3538; a cloud worker cannot edit it (`gh pr edit` is refused, the brief forbids `gh api`). Then read CI. No preview URL: `claude/*` branches get no Vercel deployment.

**Next, if wanted:** the no-signal case under "Still open" below.

---

**Read first: one difference from the round-2 brief.** The brief asks `WorkspaceGate` to keep held data on every failed re-read that is not a refusal or not-found. Built that way, 8 tests in `tickets3/__tests__/halfMadeGateRemount.test.tsx` fail: they expect the load-error card over held data after a network error. The brief says not to weaken such a test, so the gate keeps held data **only when the re-read fails signed out**, which is the reported bug. No existing expectation for other screens changed.

**Still open:** with no signal, a failed re-read can still swap the sheet for the load error. To close it, widen the condition in `WorkspaceGate` to the brief's rule and change `invalidateQueries` to `resetQueries` in that test's `eventCardShows` (tried locally on the wide rule: 20 / 20 pass, assertions unchanged; then reverted).

Add next month, signed out while saving: the sheet now stays through a tab-focus or reconnect re-read, and the draft is stored as soon as the refusal is caught, not only on "Sign in again".

## Verified on real data
- Shapes surveyed: read-only counts of course series on prod from round 1 (10 live, 1 with breaks; 8 ended, 1 with breaks; 2 archived; none without a class total). Not re-run in round 2: no new data shape is read.
- Checks run: new tests failed before the fix; `vitest run src/modules/organiser` 607 files, 18805 passed, 2 skipped; `tsc -p .` and `-p tsconfig.app.json` 0 errors in branch files; knip pass; mojibake pass; eslint 0 errors on the 3 files; low-effort code review of the wide version, no findings (the narrowed condition was not re-reviewed).
- NOT verified: a real expired session against prod; CI results on GitHub (not read); e2e suites, build, perf budgets and pre-ship in round 2; unit tests outside the organiser module.

## Phone QA
- Sizes checked: 390x844
- Walked: All dates, Add next month, one class fewer, Add, signed-out refusal, then tab hidden and shown again with the course read refused. Sheet stayed, no load-error card, draft stored, "Sign in again" 44px high, no sideways scroll (mocked data, Chromium).
- Not verified: a real phone; the sign-in round trip in a browser (covered by the screen test); other sizes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBQWvDhbuJwWzrC6ha
