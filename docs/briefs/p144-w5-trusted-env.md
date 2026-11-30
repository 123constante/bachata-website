# P144 W5: put 5 more Website workflows on the `trusted` environment

## Why
Any branch push can add a workflow that reads any repo-level secret. Fix (P144): Tier A secrets move to GitHub environment
`trusted`, which only `main` may use. W1-W4 did this for 20 jobs (merged or in review, live run green). This PR is batch W5:
it adds the environment line, plus one small split. Secrets and envs are NOT touched (repo copies stay until Phase 4).

## Files (only these 5, all in .github/workflows/)
1. ci-budget-guard.yml  job `measure` (reads CI_BUDGET_GITHUB_TOKEN). Already gated `if: github.event_name != 'push' || github.ref == 'refs/heads/main'`. Add env only.
2. deployment-storage-check.yml  job `measure` (VERCEL_TOKEN). Already gated the same way. Add env only.
3. firewall-drift-check.yml  job `measure` (VERCEL_TOKEN). Already gated the same way. Add env only.
4. io-health-guard.yml  job `poll` (IO_HEALTH_SECRET; Tier A). Push trigger is `branches: [main, master]` only. Add env only.
5. gsc-health-check.yml  job `gsc-check` (GSC_SERVICE_ACCOUNT_KEY). Push has a `paths:` filter but NO branch filter, so a branch
   push that edits scripts/check-gsc.mjs runs it on the branch ref = REFUSED by the env (job goes red). SPLIT, see below.
Do NOT add the env to any `canary` job (no Tier A secret).

## Change
For each job named above add at job level, directly after `runs-on:` (same indent as runs-on):

```yaml
    environment:
      name: trusted
      deployment: false
```

`deployment: false` is required: without it GitHub creates deployment records and fires deployment_status workflows.

gsc-health-check.yml split:
- Job `gsc-check`: add `if: github.event_name != 'push' || github.ref == 'refs/heads/main'` (same form as files 1-3) + the env.
- New job `branch-check` (no env, no secrets, `if: github.event_name == 'push' && github.ref != 'refs/heads/main'`, ubuntu-latest,
  timeout 5): checkout, setup-node 22, then: if scripts/check-gsc.mjs supports an offline/self-test mode (look for `--self-test`
  or similar in the script; do NOT add one), run it; otherwise only `node --check scripts/check-gsc.mjs` and print
  `::notice::gsc live check runs on main only (P144 trusted env)`. It must pass on a branch push. Keep every existing comment.

## Rules
- Check every other job in these 5 files: if one reads a secret from this list, add the env to it too and say so in the PR body:
  BOT_PR_TOKEN, AUTOMERGE_TOKEN, REVIEW_BOT_TOKEN, TYPES_BOT_TOKEN, GH_BOT_TOKEN, CI_BUDGET_GITHUB_TOKEN, ADMIN_READ_TOKEN,
  WEB_RUNNER_READ_TOKEN, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ACCESS_TOKEN, VERCEL_TOKEN, CLOUDFLARE_API_TOKEN, ANTHROPIC_API_KEY,
  SENTRY_*_TOKEN, GSC_SERVICE_ACCOUNT_KEY, IO_HEALTH_SECRET. VITE_* and SLACK_WEBHOOK_URL are not Tier A: no env for those alone.
- A trusted job must never check out or run a non-main ref (it checks out the run ref, which the env limits to main: fine).
- workflow_dispatch from a branch is refused by the env: accepted, write nothing for it.
- No other edits. No secret/env/settings changes. Keep all comments.
- actionlint 1.7.12+ must pass (older versions reject `deployment:`).
- PR body: table `file | job | trigger | action | why` + one line "P144 W5, plan: P144-env-secrets-plan.md". Fill every TO FILL line
  of the bot template (Verified on real data: YAML only; Phone QA: n/a, no UI path).
- Size: 5 files, ~35 lines (estimate).

## Done when
PR open, CI green, PR body table complete, no TO FILL left.
