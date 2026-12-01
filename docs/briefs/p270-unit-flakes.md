# P270: two Website unit-test flakes left after P269

## Why
Each red blocks merge-if-green on unrelated PRs; a rerun clears it. Seen on main runs 46533659092 and 46538805176
(and 46533566179). Test-only fix. Do not change product code or the hooks under test unless finding (b) proves the
hook itself is wrong; then stop and describe it in the PR body instead of changing it.

## Fix
(a) `tests/client/ticketFestivalPage.matrix.test.tsx`, the `it.each` near line 179 ('Tickets TBA' case among them):
    it awaits `waitFor(barPrimary)` and then reads `heroText()` synchronously, so the hero can still be on its
    loading text. Fix: read the hero inside the waitFor too (`await waitFor(() => expect(heroText()).toMatch(...))`),
    keep every assertion.
(b) `tests/routeRunner.test.ts` case 'test-gate-hooks.sh passes on the real hooks': the shell test
    `docs/ci-offload/acer-web/test-gate-hooks.sh` case 9b (~line 460, 'runner already gone: exit 1') got exit 0.
    It sets `WEB_RUNNER_WATCH_PID` to the value of `/proc/sys/kernel/pid_max` to fake a dead PID. Read how the hook
    under test checks that PID (kill -0 / ps / /proc/<pid>). Likely cause: on the CI runner that PID number can be
    live, or pid_max is not a valid PID (pids go up to pid_max-1) so the check behaves differently. Pick a PID that
    is provably dead: e.g. start `sleep 0 &`, `wait $!`, reuse that `$!` (just exited, reaped), or loop until
    `kill -0` fails. Change the test script only. Explain the cause you found in the PR body.
Prove each: run the file 30 times in a loop (`for i in $(seq 30); do npx vitest run <file> || break; done`) before and
after; report counts. If (a) does not fail before the fix, say so and still keep the change.

## Rules
Only these 2-3 files. Keep all comments. PR body: Verified on real data: "test-only, no data shapes"; delete
Phone QA section; add label automerge-ok (tests-only). Size: 3 files, 30 lines.

## Done when
PR open, unit shards green.
