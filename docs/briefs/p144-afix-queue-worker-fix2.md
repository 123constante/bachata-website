# P144 A-fix, fix round 2: close the r2 BLOCK on website#2644

## Why
Opus review r2 (`docs/review/2644-r2.md` on branch `claude/review-2644-r2`, read it first) closed all 5 r1 findings but
found a RED: the "Install branch deps (no secrets, no scripts)" step from fix round 1 still runs branch code. A branch
`.npmrc` with `git=./x.sh` plus a git dependency in package-lock makes npm run x.sh despite `--ignore-scripts`; that code
can read the bot token from `.git/config` (checkout persists credentials) or write NODE_OPTIONS to `$GITHUB_ENV` so the
next step (with ANTHROPIC_API_KEY) loads it. Continue on the SAME branch `claude/p144-afix-queue-worker` (PR #2644).

## Fix
1. RED: DELETE the "Install branch deps (no secrets, no scripts)" step entirely. No step between "Prepare the branch"
   and the run step may execute anything from the branch tree (no npm, no node on branch paths, no branch scripts).
   The agent installs deps itself if it needs them; it already holds the secrets while working (known limit).
2. Test `tests/queueWorkerTrusted.test.ts`: replace the round-1 npm invariant with: no step after "Prepare the branch"
   runs `npm` / `npx` / `node` except with `--prefix "$RUNNER_TEMP` or a `$RUNNER_TEMP` script path, and any step that
   writes to `$GITHUB_ENV` or `$GITHUB_PATH` after "Prepare the branch" fails the test. Mutant: re-adding the npm ci
   step is rejected.
3. AMBER: PR body "Known limit" wording: the agent's Bash holds both secrets while it works on ANY branch content
   (including files pushed by others to `claude/queue-*` and tests or lockfile code it runs), not only code it writes.
   Enabling the queue (QUEUE_ENABLED) is the owner's call with that limit known.
4. NIT: in "Checkpoint and report", the `git status --porcelain` and `git add -A` calls get the same `-c` override
   prefix as commit/push plus `-c core.fsmonitor=false`. Keep comments.
Do NOT change checkout persist-credentials (the checkpoint push needs it); note it under Not verified.

## Rules
No other edits. actionlint 1.7.12+ clean. Run tests/queueWorkerTrusted.test.ts, tests/automationPauseWorkflows.test.ts,
`node scripts/check-secrets-register.mjs` locally. PR body: add "Fix round 2" section, one line per finding.
Size: 2 files, 40 lines (estimate).

## Done when
Pushed to claude/p144-afix-queue-worker, PR #2644 checks green, body updated.
