# P144 A-fix, fix round 1: close the r1 BLOCK on website#2644

## Why
Independent Opus review r1 of PR #2644 (`docs/review/2644-r1.md` on branch `claude/review-2644-r1`, read it first)
said BLOCK. Branch code can still run while the job holds Tier A secrets (ANTHROPIC_API_KEY, GH_TOKEN from BOT_PR_TOKEN).
Continue on the SAME branch `claude/p144-afix-queue-worker` (PR #2644 is open). Do not open a new PR.
Secrets, envs and repo variables are NOT touched.

## Fix all five findings
1. RED `scripts/queue-sdk-worker.mjs`: `query()` options get `settingSources: []` so the SDK never loads the branch
   checkout's `.claude/settings.json` (its hooks run branch code with both secrets). Check the SDK's type file for the
   exact option name at the pinned version 0.3.314 (`npm i --prefix <tmp> @anthropic-ai/claude-agent-sdk@0.3.314`,
   grep `settingSources` in its `.d.ts`) and quote the line in the PR body. Keep behaviour otherwise identical.
2. AMBER `.github/workflows/queue-worker.yml` step "Checkpoint and report (always)": the workflow's own `git commit` and
   `git push` must not run branch git hooks. Use `git -c core.hooksPath=/dev/null commit ...` and
   `git -c core.hooksPath=/dev/null push ...` on those lines (comment: P144 R4, no branch .githooks with GH_TOKEN).
3. AMBER same file: add a step after "Prepare the branch" and BEFORE any step that has a secret in env:
   name "Install branch deps (no secrets, no scripts)", `npm ci --ignore-scripts --no-audit --no-fund` in the branch
   tree, no `env:` secrets. Comment why (agent needs node_modules; --ignore-scripts so no branch lifecycle code runs
   and no hooks get wired). If `npm ci` is clearly wrong for this repo (no lockfile), stop and say so in the PR body.
4. NIT `tests/queueWorkerTrusted.test.ts`: add an invariant over every step after "Prepare the branch": any `node`
   command running a `scripts/` path must run it from `$RUNNER_TEMP`; any `npm i|ci|install|run` must have
   `--prefix "$RUNNER_TEMP` OR `--ignore-scripts` with no secret in that step's env. Plus: the run script's
   `query` options include `settingSources: []` (mutant without it is rejected), and checkpoint git commit/push carry
   `core.hooksPath=/dev/null` (mutant without it is rejected).
5. NIT same test: assert both `cp` lines (queue-sdk-worker.mjs AND lib/entry-point.mjs), ideally derived from the
   runner's relative `import ... from './...'` lines so a new local import without a copy fails the test.

## Rules
- tests/automationPauseWorkflows.test.ts and the secrets-register check must stay green without EXEMPT entries.
- No other edits. Keep all comments. actionlint 1.7.12+ must pass. Run the new test and the two above locally.
- PR body: add a "Fix round 1" section: finding -> change, one line each. Keep "Known limit" (agent holds GH_TOKEN
  while it works on code it writes). "Not verified": live queue run (QUEUE_ENABLED=false; do not switch it on).
Size: 3 files, 70 lines (estimate).

## Done when
Pushed to claude/p144-afix-queue-worker, PR #2644 checks green, body updated, no TO FILL left.
