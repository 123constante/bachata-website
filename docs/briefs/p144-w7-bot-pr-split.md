# P144 W7: split bot-pr.yml so BOT_PR_TOKEN never runs on a branch-push ref

## Why
Any branch push can edit a workflow and read any repo-level secret. Fix (P144): Tier A secrets move to GitHub environment
`trusted`, which only `main` may use (deployment-branch policy main only). bot-pr.yml runs on `push` to `claude/**` / `ccr-*`:
its run ref is the pushed branch, so the env REFUSES it (job goes red). W1-W6 handled every other Website workflow.
Fix: a tokenless listener on the push; the token job moves to `workflow_run`, whose run ref is the default branch (env OK).
Secrets and envs are NOT touched (repo copies stay until Phase 4).

## Files (only these 5)
1. NEW `.github/workflows/bot-pr-trigger.yml`, `name: Bot PR trigger`:
   - `on: push: branches: ["claude/**", "ccr-*"]` (move this block verbatim from bot-pr.yml, keep its comment).
   - `permissions: {}` at top level. One job `signal`, ubuntu-latest, timeout-minutes 2, NO secrets, NO checkout,
     with the EXACT `if:` bot-pr.yml's `open-pr` job has today (review-*/done-*/deleted skip; owner click 2026-11-04 comment).
     One step echoing the branch (pass it via `env: BRANCH: ${{ github.ref_name }}`, never inline `${{ }}` in `run:`).
   - Header comment: why it exists (P144 W7), that it must stay tokenless, that bot-pr.yml listens to it by NAME.
2. `.github/workflows/bot-pr.yml`:
   - `on: workflow_run: workflows: ["Bot PR trigger"] types: [completed]`.
   - Job `open-pr` (keep the name and every step): `environment: {name: trusted, deployment: false}` after `runs-on:`;
     `if:` = `github.event.workflow_run.conclusion == 'success' && github.event.workflow_run.event == 'push'
     && !startsWith(github.event.workflow_run.head_branch, 'claude/review-') && !startsWith(github.event.workflow_run.head_branch, 'claude/done-')`
     and the head_branch must start with `claude/` or `ccr-` (defence in depth: any branch can add a workflow named "Bot PR trigger").
     VERIFY from GitHub docs what `conclusion` a run gets when its only job is skipped (branch delete, review-*): the deleted-branch
     case must not open a PR or go red. Cite the doc in the PR body.
   - Env mapping: `BRANCH: ${{ github.event.workflow_run.head_branch }}`, `SUBJECT: ${{ github.event.workflow_run.head_commit.message }}`.
     All other env and the `run:` script unchanged (it already reads them via env, never inline).
   - Checkout stays `ref: default_branch`, persist-credentials false (R4: never branch code).
   - concurrency group: `bot-pr-${{ github.event.workflow_run.head_branch }}`.
   - Update the header comment: trigger chain, P144 W7, and that the run is in main context.
3. `tests/botPrSkip.test.ts`: the `if:` table and mutants now read bot-pr-trigger.yml's `signal` job (`YML` path + the job name
   in `realIf()`), and the `on.push.branches` test reads bot-pr-trigger.yml. Add one test: bot-pr.yml `on` has only
   `workflow_run` with `workflows: ['Bot PR trigger']`, the open-pr job has `environment.name === 'trusted'`, and its `if:` names
   `claude/review-`, `claude/done-` and `conclusion == 'success'`. Add one test: bot-pr-trigger.yml contains no `secrets.` text.
   Keep the evaluator and every existing row.
4. `.github/automation/secrets-register.json` and 5. `tests/automationRegister.test.ts`: run `node scripts/check-secrets-register.mjs`
   FIRST and read how it decides "reachable from push" (rule (c)). If bot-pr.yml is no longer push-reachable its
   `untrusted_trigger_grandfathered` entry is stale: remove it (and update the test lines that pin it, ~75-84 and ~208-209, so the
   mutant test still proves rule (c) on some reader; if no reader is left, make the test build a fake one). If the checker counts
   `workflow_run` as untrusted, do NOT weaken it: say so in the PR body and leave the entry with an updated dated reason.
   Only touch these files if the checker or its test actually needs it.

## Change form for the env
```yaml
    environment:
      name: trusted
      deployment: false
```
`deployment: false` is required: without it GitHub creates deployment records and fires deployment_status workflows.

## Rules
- tests/botPrAdoptWiring.test.ts, tests/realDataVerified.test.ts, tests/prBodyStub.test.ts read bot-pr.yml steps; keep them green
  without editing them (the step body does not change).
- tests/automationPauseWorkflows.test.ts scans every workflow; the new tokenless file must pass it without an EXEMPT entry.
- workflow_run only fires for the workflow file on main: this PR's own push will NOT open a PR via the new path (expected).
- No other edits. No secret/env/settings changes. Keep all comments.
- actionlint 1.7.12+ must pass.
- PR body: table `file | job | trigger | action | why` + "P144 W7, plan: P144-env-secrets-plan.md". Fill every TO FILL line
  (Verified on real data: YAML only; Phone QA: n/a, no UI path). "Not verified": the first claude/** push after merge is the
  live proof (bot PR opens; a claude/review-* push opens none). Put the handover (what to check on first live push) in the PR body.
Size: 5 files, 150 lines (estimate).

## Done when
PR open, CI green (unit tests incl. botPrSkip, automationRegister, secrets-register check), body complete, no TO FILL left.
