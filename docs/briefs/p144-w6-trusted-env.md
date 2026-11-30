# P144 W6: split 4 Website workflows so Tier A secrets never reach a PR run

## Why
Any branch push / PR can edit a workflow and read any repo-level secret. Fix (P144): Tier A secrets move to GitHub environment
`trusted`, which only `main` may use (deployment-branch policy main only; a pull_request run has ref refs/pull/N/merge and is
REFUSED: the job goes red). W1-W5 did this for 25 jobs. This PR is batch W6: four workflows that read a Tier A secret on
`pull_request`. Each gets a split: the Tier A part runs only on main/schedule/dispatch with the env; the PR part runs without it
and never goes red because of the split. Secrets and envs are NOT touched (repo copies stay until Phase 4).

## Files (only these 4, all in .github/workflows/)
1. sitemap-submit.yml  job `sitemap-submit` (GSC_SERVICE_ACCOUNT_KEY). Trigger is push to main only. Add env only.
2. types-drift.yml  job `types-drift` (SUPABASE_ACCESS_TOKEN; triggers schedule, workflow_dispatch, pull_request on types.ts).
   Today a PR runs `npm run gen:types` FROM PR CODE with the token: that also breaks R4. Split:
   - `types-drift`: add `if: github.event_name != 'pull_request'` + env.
   - new job `types-drift-pr` (no env, no secrets, `if: github.event_name == 'pull_request'`, ubuntu-latest, timeout 5):
     no checkout needed; one step printing
     `::notice::types.ts drift vs the live schema is checked daily on main (06:17 UTC) and by types-drift-autoheal; PR runs have no DB token (P144 trusted env)`.
3. db-contract-check.yml  job `contract-check` step "Run P3 refusal codes live drift check" (P3_RULES_DB_URL, a DB password URL =
   Tier A; not set at repo level today, so the step skips). Move ONLY the `--live` half out:
   - In `contract-check`, that step keeps `node scripts/check-p3-refusal-reasons.mjs --self-test` and drops the env and the
     `--live` part (replace with an echo that the live half runs in job `p3-live`). Keep the numbered comment block, add one line.
   - New job `p3-live` (`if: github.event_name != 'pull_request'`, ubuntu-latest, timeout 5, env trusted): checkout, setup-node 22
     (no npm install unless the script needs a package: check its imports; if it does, copy the install step form used in
     contract-check), then the existing skip-if-unset block + `--live` exactly as today. Same psql note as the comment.
   - No other change in this 1390-line file. Do NOT add env to `contract-check` or `live-db-gate` (only Tier B VITE_* there).
4. bom-check.yml  job `route` (WEB_RUNNER_READ_TOKEN, Tier A; runs on push main AND pull_request; checks out the BASE commit's
   route script, never PR code). Split so the token is only read on main:
   - `route`: add `if: vars.WEB_RUNNER_LABEL != '' && github.event_name == 'push'` (keep the existing condition) + env.
   - new job `route-pr` (no env, `if: vars.WEB_RUNNER_LABEL != '' && github.event_name == 'pull_request'`): same outputs
     `target`/`runner`, one step writing `target=hosted` and `runner=ubuntu-latest` to $GITHUB_OUTPUT with a ::notice that PRs
     run hosted (P144: no runner-read token on PRs).
   - `bom-check-routed` and `bom-check` currently `needs: route`: make them read from whichever ran. Simplest correct form:
     `needs: [route, route-pr]`, outputs via `needs.route.outputs.target || needs.route-pr.outputs.target` (same for runner),
     and make sure a SKIPPED route/route-pr does not skip the dependent job (`if: ${{ !cancelled() && ... }}`: check the existing
     `bom-check` if: already uses !cancelled(); `bom-check-routed` must gain `!cancelled() &&` too). Its trust condition stays.
   - Read the long comment at the top of bom-check-routed ("Trust is checked THREE times...") and scripts/check-secrets-register.mjs
     and scripts/ci/route-runner.mjs (`await`/`fallback` modes read the route outputs) BEFORE editing; keep those guards green.
     If the route-runner `await`/`fallback` step in `bom-check` reads `needs.route.outputs.*`, switch it to the combined form.
   - Result: PR runs are always GitHub-hosted (public repo, free minutes). Push-to-main runs keep self-hosted routing.

## Change form for the env (every job named "env" above)
At job level, directly after `runs-on:` (same indent):

```yaml
    environment:
      name: trusted
      deployment: false
```

`deployment: false` is required: without it GitHub creates deployment records and fires deployment_status workflows.

## Rules
- Check every other job in these 4 files: if one reads a secret from this list, handle it the same way and say so in the PR body:
  BOT_PR_TOKEN, AUTOMERGE_TOKEN, REVIEW_BOT_TOKEN, TYPES_BOT_TOKEN, GH_BOT_TOKEN, CI_BUDGET_GITHUB_TOKEN, ADMIN_READ_TOKEN,
  WEB_RUNNER_READ_TOKEN, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ACCESS_TOKEN, VERCEL_TOKEN, CLOUDFLARE_API_TOKEN, ANTHROPIC_API_KEY,
  SENTRY_*_TOKEN, GSC_SERVICE_ACCOUNT_KEY, IO_HEALTH_SECRET, P3_RULES_DB_URL. VITE_*, CI_BYPASS_HEADER and SLACK_WEBHOOK_URL are
  Tier B: no env for those alone.
- A trusted job must never check out or run a non-main ref or PR code (R4).
- Never let a PR run go red because of the split: on THIS PR, bom-check, db-contract-check and types-drift (if it triggers)
  must be green, with the new PR-side jobs running and the trusted jobs skipped.
- workflow_dispatch from a branch is refused by the env: accepted, write nothing for it.
- No other edits. No secret/env/settings changes. Keep all comments.
- actionlint 1.7.12+ must pass (older versions reject `deployment:`).
- PR body: table `file | job | trigger | action (env added / split / gated) | why` + one line "P144 W6, plan: P144-env-secrets-plan.md".
  Fill every TO FILL line of the bot template (Verified on real data: YAML only; Phone QA: n/a, no UI path). Add a
  "Not verified" line: main-side runs of the new/changed trusted jobs are only proven after merge.
- Write docs/handover-p144-w6-trusted-env.md (short: what changed per file, what to check on the first main run).
Size: 5 files, 120 lines (4 workflows + 1 handover doc; estimate).

## Done when
PR open, CI green (incl. bom-check, db-contract-check), PR body table complete, no TO FILL left.
