# HANDOVER: keep-past-ui

Done: flag `organiserKeepPast`; `series.remove` kind + `seriesRemoveCommand`; `removePlan`, `removeBlocked`, `goingWarning` (shared with End sheet), Remove sheet + Blocked sheet in StatusSheet, status-row subtitle; unit tables in seriesCommands.test.ts.
Left: open the PR (gh pr create is refused; `gh api` is banned by the task, so no PR exists yet; PR body is ready, both body checks exit 0); run lint chain and pre-ship; 390x844 walk with flag on.
Fix 1 (review r1): removePlan counts kept dates only when series status is live or paused; draft/pending_review etc. give stays false, staysText null. Tests: existing rows now live; added draft, pending_review, paused rows. New rows failed against unfixed code (draft and pending_review: 2 failed), pass now.
Verified: tsc run on pre-commit tree: 0 errors in branch files. vitest src/modules/organiser: 515 files, 17190 tests pass.
Not verified: prod shapes, real server refusal text, browser walk, CI, lint chain / pre-ship.
