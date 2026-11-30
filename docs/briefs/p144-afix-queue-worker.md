# P144 A-fix: queue-worker.yml must not run branch code with Tier A secrets

## Why
P144 moves Tier A secrets into GitHub environment `trusted` (main-only branch policy). Rule R4: a trusted job must never
run code from a non-main ref while it holds Tier A secrets. `.github/workflows/queue-worker.yml` job `work` (already on
`environment: trusted`, W2) checks out `claude/queue-<issue>` in "Prepare the branch", then runs that branch's
`scripts/queue-sdk-worker.mjs` with `ANTHROPIC_API_KEY` + GH_TOKEN (from secret BOT_PR_TOKEN), and runs `npm i` inside the branch tree.
A branch that edits `scripts/queue-sdk-worker.mjs` or `package.json` (lifecycle scripts) would run with both secrets.
The workflow is inert today (repo var `QUEUE_ENABLED=false`), but this must be closed before Phase 4 (repo copies deleted).
Secrets, envs and repo variables are NOT touched.

## Files (max 3)
1. `.github/workflows/queue-worker.yml`, job `work`:
   - New step right after `actions/setup-node`, BEFORE "Prepare the branch": copy the main-checkout runner script
     (`scripts/queue-sdk-worker.mjs`, plus any local file it imports: read the script first and list them) into
     `$RUNNER_TEMP/queue-runner/`. The checkout at that point is the default branch (main): say so in a comment.
   - "Install the Agent SDK": install into `$RUNNER_TEMP/queue-runner` (e.g. `npm i --prefix "$RUNNER_TEMP/queue-runner"
     --no-save --no-audit --no-fund --ignore-scripts @anthropic-ai/claude-agent-sdk@0.3.314`), never in the branch tree.
     Check how the script resolves the SDK (ESM resolution walks up from the script file, so the copy next to its
     node_modules resolves it); prove it with a local `node -e` import from that dir.
   - "Run the worker": `node "$RUNNER_TEMP/queue-runner/queue-sdk-worker.mjs"`; the agent's working directory stays the
     branch checkout (cwd unchanged). If the script uses `import.meta.url` / `__dirname` to find repo files, make it use
     `process.cwd()` or an env var instead and say so.
   - Header comment: add one P144 line: the runner script comes from main, never from the queue branch (R4).
2. `scripts/queue-sdk-worker.mjs`: only if item 1 needs it (path resolution). Keep behaviour identical otherwise.
3. One test (existing queue test file if there is one, else `tests/queueWorkerTrusted.test.ts`): parses queue-worker.yml and
   asserts (a) the run step's command path starts with `$RUNNER_TEMP`, (b) the copy step comes before "Prepare the branch",
   (c) the install step has `--ignore-scripts` and `--prefix`. Include one mutant (old command line) that the test rejects.

## Known limit (write it in the PR body, do not try to fix)
The agent itself still holds `GH_TOKEN` while it works on branch code it writes; that is the queue's design (owner-enabled
only via `QUEUE_ENABLED`). This PR removes only the "a pushed branch swaps the runner" path.

## Rules
- tests/automationPauseWorkflows.test.ts and the secrets-register check must stay green without EXEMPT entries.
- No other edits. No secret/env/variable changes. Keep all comments. actionlint 1.7.12+ must pass.
- PR body: table `file | job | change | why` + "P144 A-fix, plan: P144-env-secrets-plan.md". Fill every TO FILL line
  (Verified on real data: YAML + local import proof only; Phone QA: n/a, no UI path). "Not verified": a live queue run
  (QUEUE_ENABLED=false; not to be switched on for this).
Size: 3 files, 80 lines (estimate).

## Done when
PR open, CI green, body complete, no TO FILL left.
