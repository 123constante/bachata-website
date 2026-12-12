# HANDOVER: keep-past-ui

Done: flag `organiserKeepPast`; `series.remove` kind + `seriesRemoveCommand`; `removePlan`, `removeBlocked`, `goingWarning` (shared with End sheet), Remove sheet + Blocked sheet in StatusSheet, status-row subtitle; unit tables in seriesCommands.test.ts.
Left: open the PR (gh pr create is refused; `gh api` is banned by the task, so no PR exists yet; PR body is ready, both body checks exit 0); run lint chain and pre-ship; 390x844 walk with flag on.
tsc run on pre-handover commit: 0 errors in branch files. vitest src/modules/organiser: 515 files pass. check:mojibake clean.
Not verified: prod shapes, real server refusal text, browser walk, CI.
