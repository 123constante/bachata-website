# hunt-w3-misc handover

- State: B30, B58, B65, B73, B74, B75 done on `claude/hunt-w3-misc`, one commit each plus a test follow-up.
- PR: not opened. `gh pr create` needs GraphQL (refused) and the task forbids `gh api`. Body is ready in `hunt-w3-misc-pr-body.md`.
- tsc run on dafc2f3: 0 errors (npm run typecheck and tsc --noEmit -p .).
- Unit suite (6 shards): green except tests that are network-bound (`*.contract.test.ts`) or depend on this sandbox (`tests/integrityCouldNotRun.test.ts`: typescript resolves in its temp repo). Neither touches branch files. After the last follow-up only the affected files were re-run, not every shard.
- Lint: 8 links fail here and on main (onboarding-write-doors, no-social-word, lint:architecture, rpc-typing, years-dancing-formatter x2, wallclock-brand, journey-grid).
- Next: open the PR, wait for CI, then the items under "Left" and "Not verified" in the PR body.

## Fix round 1 (review 3739-r1) -- hunt_w3_misc_r1_fixed

- Fixed: the blocking finding. Back during the finish check on the last question is now kept: no `onDone`, no error on the earlier question, and the edit is saved on Next.
- Also: the step ref is set in a layout effect, not during render (review nit 3; `check-hook-lint` failed on it). Other nits not done.
- Verified: 2 new tests failed on the unfixed code and pass now; typecheck, hook lint, knip, dancer-area isolation, mojibake pass. Full unit suite: 44217 passed, 17 failed (12 in 4 network-bound `*.contract.test.ts` files, 5 in `tests/integrityCouldNotRun.test.ts`, as the review saw on main). It ran with the fix, before the layout-effect change; the onboarding, setup-profile and page tests were re-run after it.
- Lint: 8 of 40 links fail, the same names the review found on main.
- Not verified: CI, a browser or phone walk, e2e. A short /code-review (low) returned no findings.
- PR body: the review names no text to change; `hunt-w3-misc-pr-body.md` now mentions the finish check.
