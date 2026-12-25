# Who still needs what: fix round 2

Brief: `docs/briefs/who-needs-what-screens-fix2.md` (branch `brief/who-needs-what-screens-fix2`). PR #3652. Code head: d09f9d289.

## Done
1. Winner with a held phone number: the first tap warns, a second tap with the same number carries on without saving it,
   a changed number is saved again, and a reload takes two taps again.
2. The read of nationality, languages and start year gives up after 6 seconds (in `useMoreQuestions`, so
   `/finish-profile`, the redirect around it and onboarding share it).
3. `/finish-profile` takes the questions' history entries away after Not now or the last answer.

## Checks
- tsc run on d09f9d289: 0 errors in branch files.
- Knip, dancer-area isolation and mojibake: passed (before the final two-line const change).
- `npm run test:unit`: 43330 passed, 17 failed, 26 skipped. The failures are in 5 files this branch does not touch
  (`*.contract.test.ts` and `integrityCouldNotRun.test.ts`); not compared against a run on main.
- The five new tests failed on the unfixed code and pass now.
- Held-number screen in a real browser at 390 and 320 with a faked save: message shown, nothing spills sideways,
  second tap finishes, one save sent.

## Not verified
- CI results and the preview build for this head (no GitHub API from this worker); PR body not edited.
- The `/finish-profile` changes in a real browser, and anything against a real signed-in account.

## Left
Nothing from the brief. No merge, approve or apply.
