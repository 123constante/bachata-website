# P144 W4b: split cloudflare-purge-on-deploy so CLOUDFLARE_API_TOKEN only runs on a main-ref run

## Why
P144 moves Tier A secrets to GitHub environment `trusted` (deployment-branch policy main only). The `purge` job runs on
`deployment_status`; for a Vercel deployment the run ref is the deployment SHA (GITHUB_REF empty), so the env REFUSES it
(found in #2621 review r1, which kept `purge` off the env). Fix: a tokenless listener on deployment_status that dispatches the
same workflow on main; only the dispatch run reads the token. Secrets and envs are NOT touched (the repo copy of
CLOUDFLARE_API_TOKEN stays until this is merged and the first env run is green; Phase 4 removes it).

## Files (only these, max 3)
1. `.github/workflows/cloudflare-purge-on-deploy.yml`:
   - `workflow_dispatch.inputs` gain optional string inputs `deploy_sha`, `deploy_id`, `deploy_url`, `creator` (default '').
   - New job `dispatch` (first in `jobs:`): same `if:` as purge's deployment_status half (state success AND environment
     Production, AND `github.event_name == 'deployment_status'`), ubuntu-latest, timeout 3, `permissions: actions: write`
     (job level), NO secrets, NO checkout. One step: `gh workflow run cloudflare-purge-on-deploy.yml --ref main -f scope=html
     -f deploy_sha=... -f deploy_id=... -f deploy_url=... -f creator=...` with every value passed through `env:` (never inline
     `${{ }}` in `run:`), `GH_TOKEN: ${{ github.token }}`, `GH_REPO: ${{ github.repository }}`.
     GITHUB_TOKEN may trigger workflow_dispatch (documented exception); cite the doc in the PR body.
   - `purge`: `if: github.event_name == 'workflow_dispatch'` only, plus
     `environment: {name: trusted, deployment: false}` after `runs-on:`.
     Env mapping: `SHA: ${{ inputs.deploy_sha || github.sha }}`, `DEPLOY_ID: ${{ inputs.deploy_id }}`,
     `DEPLOY_URL: ${{ inputs.deploy_url || 'manual run' }}`, `CREATOR: ${{ inputs.creator || github.actor }}`.
     Validate at the top of the script: SHA `^[0-9a-f]{40}$`, DEPLOY_ID empty or digits, DEPLOY_URL empty/'manual run' or
     `^https://[A-Za-z0-9.-]+(/.*)?$`; on a bad value `::error::` and exit 1 (inputs are caller-controlled text now).
     The rest of the script is unchanged; check every place that used `github.event.*` reads the new env instead.
   - Top-level `permissions` stay `contents: read, deployments: read`; concurrency stays (the dispatch run is serialised there;
     give the `dispatch` job its own job-level concurrency group so a listener never waits behind a 2-minute purge).
   - Header comment: add a "TRIGGER CHAIN (P144 W4b)" paragraph: why (env refuses SHA refs), the extra ~10-20 s latency, and
     that the 60s second pass is unchanged. Keep every existing comment.
2. `docs/ops/cloudflare-purge.md`: one short section on the two-run chain and how to read it in the Actions list.
3. Only if a test or guard pins this workflow's `on:` or job list (grep tests/ and scripts/ for the filename first): update it.

## Change form for the env
```yaml
    environment:
      name: trusted
      deployment: false
```
`deployment: false` is required: without it GitHub creates deployment records and fires deployment_status workflows (a loop here).

## Rules
- A trusted job must never check out or run a non-main ref (purge has no checkout; keep it so).
- No other edits. No secret/env/settings changes.
- actionlint 1.7.12+ must pass.
- PR body: table `file | job | trigger | action | why` + "P144 W4b, plan: P144-env-secrets-plan.md". Fill every TO FILL line
  (Verified on real data: YAML only; Phone QA: n/a, no UI path). "Not verified": the first production deploy after merge is the
  live proof (listener run green, then a workflow_dispatch run on main green with `Path taken:` line).
Size: 2 files, 80 lines (estimate).

## Done when
PR open, CI green, body complete, no TO FILL left.
