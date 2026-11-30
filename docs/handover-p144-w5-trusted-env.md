# Handover: P144 W5 trusted env (dt_ff39693e0ad6)

## Done
- 5 workflows edited per brief docs/briefs/p144-w5-trusted-env.md (branch `claude/p144-w5-trusted-env`, commit 20beae4).
- gsc-health-check split: `gsc-check` gated + env; new `branch-check` (syntax check + notice; script has no self-test mode).

## Left / next steps
- PR NOT opened: the worker was told never to run `gh api`, and `gh pr` is refused in this sandbox. Open a PR from
  `claude/p144-w5-trusted-env` into `main` with the body below (both label checkers exit 0 on it).
- actionlint 1.7.12 not run locally (download refused); confirm in CI.
- Add the Vercel preview URL to the PR body once the PR exists (YAML-only change; preview is incidental).

## PR body (title: `ci(p144-w5): put 5 workflows on the trusted environment`)

P144 W5, plan: P144-env-secrets-plan.md

Puts the Tier A secret-reading job of 5 more workflows on the `trusted` environment (main only), with `deployment: false`. No secret, env or settings changes; all comments kept.

| file | job | trigger | action | why |
|---|---|---|---|---|
| ci-budget-guard.yml | measure | schedule, dispatch, push (gated non-push or main) | add env | reads CI_BUDGET_GITHUB_TOKEN |
| deployment-storage-check.yml | measure | schedule, dispatch, push (gated non-push or main) | add env | reads VERCEL_TOKEN |
| firewall-drift-check.yml | measure | schedule, dispatch, push (gated non-push or main) | add env | reads VERCEL_TOKEN |
| io-health-guard.yml | poll | schedule, dispatch, push to main/master | add env | reads IO_HEALTH_SECRET |
| gsc-health-check.yml | gsc-check | schedule, dispatch, push (paths, no branch filter) | add `if: github.event_name != 'push' \|\| github.ref == 'refs/heads/main'` + env | reads GSC_SERVICE_ACCOUNT_KEY; a branch push would be refused by the env |
| gsc-health-check.yml | branch-check (new) | push on non-main ref | new job, no env, no secrets: `node --check scripts/check-gsc.mjs` + notice | check-gsc.mjs has no self-test mode, so branch pushes get a syntax check only |

Other jobs checked: the `canary` jobs in the first four files read no secret, so no env. No other job in these 5 files reads a Tier A secret.

## Verified on real data
- Shapes surveyed: YAML only, no data path; parsed all 5 files with the `yaml` package and confirmed each job's `if` and `environment` (only the 5 target jobs carry `trusted`, canaries and branch-check carry none).
- Checks run: yaml parse of all 5 files; `node --check scripts/check-gsc.mjs` (the new branch-check step) passes; check-secrets-register, check-workflow-artifact-policy, check-script-conventions all exit 0; CRLF preserved on every line; lint-workflow-notification exits 1 on main too (pre-existing seo-recheck-2026-12-25.yml finding, not touched here).
- NOT verified: actionlint 1.7.12 was not run locally (binary download refused in the worker sandbox), so `deployment:` acceptance rests on the identical W1-W3 blocks that passed CI; live trusted-env runs happen only on main after merge; io-health-guard push on `master` would be refused by the env (no master branch expected).
