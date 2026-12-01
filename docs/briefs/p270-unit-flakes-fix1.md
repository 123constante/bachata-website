# P270 fix round 1: close the r1 BLOCK on website#2646

Size: 3 files, 40 lines

## Why
Review r1 (`docs/review/2646-r1.md` on branch `claude/review-2646-r1`; read it first) BLOCKED the 9b change.
The 9b red (`FAIL runner already gone: exit 1: expected 1, got 0`, runs 46533659092 and 46538805176) is a race in the
HOOK, not a live PID: in `docs/ci-offload/acer-web/gate-job-started.sh` the detached holder writes `$HOLDER_PID_FILE`
(the printf at ~line 363) BEFORE it checks the watched PID (`wstart=...; [ -z "$wstart" ] && exit 4`). The parent polls
the pid file every 0.1 s; if it reads the file while the holder is still alive, `starttime` matches and it prints
`verdict ok` and exits 0.

## Do (branch `claude/p270-unit-flakes`, PR #2646)
1. `docs/ci-offload/acer-web/gate-job-started.sh`: inside the holder `bash -c` body, move the two lines
   `wstart=; [ -n "$3" ] && wstart=$(st "$3")` and `[ -n "$3" ] && [ -z "$wstart" ] && exit 4` (and the `st()` definition
   they need) ABOVE the pid-file printf, still AFTER `flock -n 9 || exit 1`. Nothing else in the hook changes: exit codes,
   lock release on exit, parent logic all stay as they are.
2. `docs/ci-offload/acer-web/test-gate-hooks.sh` case 9b: REVERT this PR's loop and comment back to main's
   `W3=$(cat /proc/sys/kernel/pid_max)` and main's comment (`/proc/<pid_max>` never exists; it was already provably dead).
3. `tests/client/ticketFestivalPage.matrix.test.tsx`: keep the r1-PASS hero wait (drop the redundant
   `&& s.lifecycle !== 'ended'` clause). Also wrap the two synchronous `heroText()` reads right after `waitFor(barPrimary)`
   at ~lines 251 and 264 in `await waitFor(() => expect(heroText()).toBe(...), { timeout: 3000 })` (review NIT). Do not weaken
   any assertion.

## Prove
- On Linux (the cloud sandbox is Linux): `bash docs/ci-offload/acer-web/test-gate-hooks.sh` all cases pass, then run case 9b
  in a loop 50 times (or the whole script 10 times) with zero `FAIL`. Before the hook fix, show at least one 9b FAIL in a
  loop if you can reproduce it (say so honestly if it did not reproduce).
- `npx vitest run tests/routeRunner.test.ts tests/client/ticketFestivalPage.matrix.test.tsx` green, festival file 5 runs in a row.
- PR body: update the description (tests + one hook line). Note under "NOT verified": the Acer machine still runs its
  installed copy of gate-job-started.sh until it is redeployed from main.

## Out of scope
Any other hook, workflow or test. No new files.
