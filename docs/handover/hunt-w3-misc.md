# hunt-w3-misc handover

- State: B30, B58, B65, B73, B74, B75 done on `claude/hunt-w3-misc`, one commit each plus a test follow-up.
- PR: not opened. `gh pr create` needs GraphQL (refused) and the task forbids `gh api`. Body is ready in `hunt-w3-misc-pr-body.md`.
- tsc run on dafc2f3: 0 errors (npm run typecheck and tsc --noEmit -p .).
- Unit suite (6 shards): green except tests that are network-bound (`*.contract.test.ts`) or depend on this sandbox (`tests/integrityCouldNotRun.test.ts`: typescript resolves in its temp repo). Neither touches branch files. After the last follow-up only the affected files were re-run, not every shard.
- Lint: 8 links fail here and on main (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing, years-dancing-formatter x2, wallclock-brand, journey-grid).
- Next: open the PR, wait for CI, then the items under "Left" and "Not verified" in the PR body.
