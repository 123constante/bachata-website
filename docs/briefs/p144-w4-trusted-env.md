# P144 W4: put 4 more Website workflows on the `trusted` environment

## Why
Any branch push can add a workflow that reads any repo-level secret. Fix (P144): Tier A secrets move to GitHub environment
`trusted`, which only `main` may use. W1-W3 did this for 16 jobs (merged, live run green). This PR is batch W4: it only adds the
environment line. Secrets and envs are NOT touched (repo copies stay until Phase 4, so nothing breaks).

## Files (only these 4, all in .github/workflows/)
1. weekly-digest.yml  (job `digest`; schedule / dispatch; reads GSC_SERVICE_ACCOUNT_KEY, ADMIN_READ_TOKEN)
2. live-qa.yml  (job `live-qa`; dispatch only; reads SUPABASE_ACCESS_TOKEN)
3. deploy-production-trial.yml  (job `deploy-preview` ONLY; push to main; reads VERCEL_TOKEN). Do NOT add it to job `decide` (no Tier A secret).
4. cloudflare-purge-on-deploy.yml  (job `purge`; deployment_status / dispatch; reads CLOUDFLARE_API_TOKEN)

## Change
For each job named above add at job level, directly after `runs-on:` (same indent as runs-on):

```yaml
    environment:
      name: trusted
      deployment: false
```

`deployment: false` is required: without it GitHub creates deployment records and fires deployment_status workflows
(prod-smoke, cloudflare-purge itself = a loop).

## Rules
- Check every other job in these 4 files: if one reads a secret from this list, add the env to it too and say so in the PR body:
  BOT_PR_TOKEN, AUTOMERGE_TOKEN, REVIEW_BOT_TOKEN, TYPES_BOT_TOKEN, GH_BOT_TOKEN, CI_BUDGET_GITHUB_TOKEN, ADMIN_READ_TOKEN,
  WEB_RUNNER_READ_TOKEN, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ACCESS_TOKEN, VERCEL_TOKEN, CLOUDFLARE_API_TOKEN, ANTHROPIC_API_KEY,
  SENTRY_*_TOKEN, GSC_SERVICE_ACCOUNT_KEY. VITE_* and SLACK_WEBHOOK_URL are not Tier A: no env for those alone.
- If a listed job ALSO runs on pull_request or on a push to a non-main branch, STOP and report it in the PR body instead.
- cloudflare-purge `purge`: the deployment_status run ref is the deployment's commit SHA. Add the env anyway; the planner checks
  the first purge run after merge. Write one line in the PR body: "purge: deployment_status ref = SHA, verify first run after merge".
- No other edits. No secret/env/settings changes. Keep all comments.
- actionlint 1.7.12+ must pass (older versions reject `deployment:`; the repo pins none).
- PR body: table `file | job | trigger | action | why` + one line "P144 W4, plan: P144-env-secrets-plan.md". Fill every TO FILL line
  of the bot template (Verified on real data: YAML only; Phone QA: n/a, no UI path).
- Size: 4 files, 15 lines (estimate).

## Done when
PR open, CI green, PR body table complete, no TO FILL left.
