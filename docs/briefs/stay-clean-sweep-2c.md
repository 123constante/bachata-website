# Stay clean, sweep 2 fix: make PR 3092 green

Repo `123constante/bachata-website`. Branch `claude/stay-clean-sweep-2` (existing, PR 3092). Push to it; open no new PR.
Size: 8 files, 120 lines
Design: none. No screen may change.

Read this brief with `git fetch origin brief/stay-clean-sweep-2c && git show FETCH_HEAD:docs/briefs/stay-clean-sweep-2c.md`.

## Red on head c81ba0c47
1. `tests/personCardS5.test.ts` "a DJ who dances, from /dancers, with worlds ON": expected ['/people/p','dj'] to equal ['/djs/p','dj'].
2. One test in `tests/publicLinkRel.test.ts` for `src/modules/person-page/PersonPage.tsx` (the links it counted were in the deleted tabbed page).
3. Four snapshots in `tests/regression/today/directoryAttendance.today.test.tsx` (/dancers, mixed shapes).
4. `scripts/check-dancer-area-isolation.mjs`: fails only because files under `src/modules/dancer-app/` changed. First try reverting those files (tests and snapshot) to `origin/main`; extra flag keys in mocks are harmless.

## Rule
The switch `personHub` has been ON in production, so production behaviour is the truth. For each red test, find out whether the test described the flag-OFF behaviour (update or delete that case) or the code now differs from what production showed with the flag ON (fix the CODE). Say which, per test, in the PR body. Never refresh a snapshot without reading the diff and naming every changed line's cause.
If the dancer-app revert cannot pass, stop and say why; do not edit the allow-list or the checker.

## Done
All unit tests, tsc (`-p tsconfig.app.json`), lint chain, knip, build and the isolation check pass; PR body checkers exit 0.
