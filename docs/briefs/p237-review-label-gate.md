# P237: `review-label-gate` check (first step to a ruleset that refuses un-reviewed merges)

Size: 2 files, ~120 lines

## Why
The independent review result is a PR label `review-passed`, added by user `kiki-claude-bot` (bin review-passed.mjs, only after the latest push). A GitHub ruleset can only require a status CHECK, not a label, so today nothing server-side refuses an un-reviewed merge (P237, P249). This adds the check. It is NOT required yet: the owner rolls the ruleset out after a week of clean runs (evaluate mode is not available on this plan).

## Do (branch `claude/p237-review-label-gate`)
1. New workflow `.github/workflows/review-label-gate.yml`, name `Review label gate`, job id `gate`:
   - `on: pull_request` types `[opened, synchronize, reopened, labeled, unlabeled, ready_for_review]`, branches `[main]`. Never `pull_request_target`. `permissions: contents: read, pull-requests: read, issues: read`. `timeout-minutes: 5`. Concurrency group per PR number, cancel-in-progress true.
   - Checkout, setup-node 22 (same pinned actions as `owner-approval.yml`), run `node scripts/review-label-gate.mjs` with `GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}`, `PR_NUMBER`, `REPO`.
2. New `scripts/review-label-gate.mjs` with an exported pure function `decide({pr, labelEvents, commits})` plus a thin main that fetches data with `fetch` against the GitHub REST API (no new dependencies):
   - PASS (exit 0) when head ref starts `claude/review-` or the PR author is `dependabot[bot]` (print which rule).
   - Otherwise PASS only if the label `review-passed` is on the PR AND its newest `labeled` event (issues/{n}/events) has actor `kiki-claude-bot` AND that event is later than the head commit's committer date. Else FAIL (exit 1) with one plain line saying which part is missing.
   - Any fetch error: FAIL closed with the error line.
3. Unit tests `scripts/__tests__/review-label-gate.test.mjs` (vitest, same folder style as other scripts tests): label by bot after commit passes; label before the commit fails; label by another actor fails; no label fails; review branch passes; dependabot passes; unlabeled-then-relabeled uses the newest event.

## Prove
- `npx vitest run scripts/__tests__/review-label-gate.test.mjs` green; `npm run lint` and workflow-lint pass.
- State that the workflow is NOT a required check and no ruleset change is part of this PR.

## Out of scope
Rulesets, branch settings, secrets, any other workflow, queue-worker. No change to review-passed.mjs.
