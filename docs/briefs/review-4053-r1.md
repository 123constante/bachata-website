# Review: PR 4053 (website), round 1

Size: 1 files, 20 lines

Review only. Change no code, do not merge or approve.

Builder branch: `claude/flaky-ci-tests`, head `e7445a324cc8eb0dde5bc2fbfc3378991baebd5a`.
Two flaky unit tests. Check that the shake timer cleanup in `AccountLinkPanel.tsx` changes no behaviour,
and that the `waitFor` in `city-switch/__tests__/nearby.test.tsx` does not weaken the test.
A finding blocks only with proof from current code or a command you ran. Quick review.

## Output

Write `docs/review/4053-r1.md` on your branch `claude/review-4053-r1`, and push it. First line must be
`# Review PR 4053 round 1, head e7445a324cc8eb0dde5bc2fbfc3378991baebd5a`.
Exactly one line `## Verdict: PASS`, `## Verdict: PASS WITH NITS` or `## Verdict: BLOCK`.
One line per finding: `path:line: severity: problem. fix.` Stop after the push and report.

## Six situations

- Signed out: n/a because only timer cleanup and a test change.
- No signal: n/a because no request changes.
- Reload or back: n/a because no navigation changes.
- Second save: n/a because nothing is saved.
- Account type: n/a because no account rule changes.
- Off or not loaded: n/a because no switch or loading state changes.
