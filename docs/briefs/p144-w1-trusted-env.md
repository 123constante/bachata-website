# P144 W1: put 5 Website workflows on the `trusted` environment

## Why
Any branch push can add a workflow that reads any repo-level secret. Fix (P144): Tier A secrets move to GitHub environment
`trusted`, which only `main` may use. This PR is batch W1 of the move: it only adds the environment line. Secrets and envs are
NOT touched here (repo copies stay until Phase 4, so nothing breaks).

## Files (only these 5, all in .github/workflows/)
1. auto-merge-on-open.yml  (job `arm`, pull_request_target)
2. automation-identity-check.yml  (job `identity`, push main / schedule / dispatch)
3. autopilot.yml  (jobs `arming`, `autopilot`, `announce-failure`; schedule / dispatch)
4. bot-automerge.yml  (job `decide`, pull_request_target)
5. pr-auto-rebase.yml  (job `rebase`, schedule / dispatch)

## Change
For every job above (and any other job in these files that reads one of: BOT_PR_TOKEN, AUTOMERGE_TOKEN, REVIEW_BOT_TOKEN,
TYPES_BOT_TOKEN, GH_BOT_TOKEN, CI_BUDGET_GITHUB_TOKEN, ADMIN_READ_TOKEN, WEB_RUNNER_READ_TOKEN, SUPABASE_SERVICE_ROLE_KEY,
SUPABASE_ACCESS_TOKEN, VERCEL_TOKEN, CLOUDFLARE_API_TOKEN, ANTHROPIC_API_KEY, SENTRY_*_TOKEN, GSC_SERVICE_ACCOUNT_KEY) add at job level:

```yaml
    environment:
      name: trusted
      deployment: false
```

`deployment: false` is required: without it GitHub creates deployment records and fires deployment_status workflows
(prod-smoke, cloudflare-purge, ...).

## Rules
- These triggers all run with ref = main (pull_request_target, schedule, workflow_dispatch from main, push to main), so the env
  policy allows them. If you find a job here that ALSO runs on pull_request or on a push to a non-main branch, STOP and report it
  in the PR body instead of adding the env (it would go red). workflow_dispatch from a branch is fine to let fail.
- No other edits. No secret/env/settings changes. Keep comments.
- actionlint must pass. If the repo's pinned actionlint rejects `deployment: false`, bump the pin in the same PR and say so.
- PR body: table `file | job | trigger | action` + one line "P144 W1, plan: P144-env-secrets-plan.md".
- Size: 5 files, 30 lines (estimate).

## Done when
PR open, CI green, PR body table complete.
