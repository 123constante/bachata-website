# Handover: hunt-kind-keep-2 (B80 + P761), PR #3706

- Done: brief version 2, all three points, on top of 92e5336fc. Code head bb43ac858; this later commit adds only this file.
- tsc run on bb43ac858: 0 errors in branch files (`tsconfig.app.json` after typegen, and `tsc -p .`).
- Left: replace the PR description with everything below the line (both body checkers exit 0 on it) and add the preview URL. A cloud session cannot edit the PR: `gh pr edit` is refused here and the ticket bans `gh api`. PR checks on GitHub were not read for the same reason.
- The repo's git hooks did not run (not executable in this sandbox); `--no-verify` was not used. No separate /code-review round was run.
- Size: about 40 lines over the brief's 200, in its 3 files plus this one. Tests are more than half.

| Check | Result |
|---|---|
| test:unit (two halves) | 44072 passed, 18 failed. 17 are the live-database contract files and `integrityCouldNotRun`, the same as the earlier handover recorded for main. The other, one `goLive.matrix` test, timed out under load and passed 3 runs out of 3 alone; it does not use this code |
| lint | 8 links red, the same 8 on main with the same findings; eslint on changed files has 0 errors |
| knip, dancer-area isolation, mojibake | pass |
| e2e walk-p3-create-kinds | 4 passed |

To look at separately (not changed here): for "Other dates", `savePlan` sends `series.add_date` only for the extra dates, and the server makes no first-date row for a repeating event with no rule. The first date may be missing on such a draft. Read from the code only, not reproduced.

---

## Summary
Bug hunt B80 + P761. Changing the kind of night keeps what was typed, on the same draft. Back and the phone back on a saved draft save everything, like Cancel.

Fixes for the review that blocked this PR:

1. **A chosen date is never lost (blocking).** One night on 5 Dec, changed to weekly from 12 Dec, changed back to one night: the date now moves to 12 Dec instead of adding 12 Dec and cancelling 5 Dec. If the chosen date is already cancelled on the server (left by an earlier change), it is brought back and the event leaves the other date. If the server refuses, the person sees the error and Try again finishes the job. This covers weekly nights that start on a cancelled date too.
2. **Kinds cannot be picked while anything is still saving**, including a save that started before the person went back to step 1.
3. **The test server keeps rows as the real one does**: cancelled rows stay, a one-date save does not replace rows, and adding a date that already has a row does nothing. 6 of the new tests fail on 92e5336fc and pass now.

Different from the brief: `occurrence.restore` does not exist on prod. The command that brings a date back is `occurrence.cancel` with `cancelled: false` (already in the code as `uncancelCommand`), so that is what is sent.

An event that is already one date cannot be cut down by the server, so in the brought-back case it goes back to repeating for one step first. If that stops half way, the next save finishes it.

Also kept from before: organisers never delete a date (owner answer 20), and a draft whose Save stopped half way keeps its kind.

## Verified on real data
- Shapes surveyed: read-only counts of production drafts today: 2 one-date (1 date each), 1 repeating without a rule (1 date), 2 repeating with a rule (68 dates, 38 at most), 1 festival. None has a cancelled date. The live SQL for first date, add, move, cancel or bring back, and cut down to one date was read the same way.
- Checks run: full unit suite, typecheck, eslint on changed files, lint chain compared with main, knip, dancer-area isolation, mojibake, e2e walk-p3-create-kinds, and a browser walk with a mocked server.
- NOT verified: these commands on a real draft in production. Only stand-ins written from the live SQL were used.

## Phone QA
- Sizes checked: 390x844 and 320x640. Nothing spills sideways.
- Walked: one night on 5 March, weekly from 12 March, one night again, then 5 March chosen while cancelled on the server. It saved on 5 March only, with no refused save. Kinds were greyed out while saving.
- Not verified: a real phone and a signed-in walk on the preview.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01WoGkiBydVEvok3QWfdBMZy
