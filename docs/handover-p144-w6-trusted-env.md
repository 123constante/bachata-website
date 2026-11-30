# Handover: P144 W6, four Website workflows split onto the `trusted` environment

Brief: `docs/briefs/p144-w6-trusted-env.md` (branch `brief/p144-w6-trusted-env`). Plan: P144-env-secrets-plan.md.
No secrets, environments or settings were changed.

## What changed, per file

| file | job | trigger | action | why |
|---|---|---|---|---|
| sitemap-submit.yml | `sitemap-submit` | push main | env added | reads GSC_SERVICE_ACCOUNT_KEY |
| types-drift.yml | `types-drift` | schedule, dispatch (PR now skipped) | gated + env added | reads SUPABASE_ACCESS_TOKEN and ran `gen:types` from PR code (R4) |
| types-drift.yml | `types-drift-pr` (new) | pull_request | new, no env | one `::notice`: drift is checked daily on main and by types-drift-autoheal |
| db-contract-check.yml | `contract-check` step 73 | all | split | keeps `--self-test`; drops P3_RULES_DB_URL and `--live` (echo points to p3-live) |
| db-contract-check.yml | `p3-live` (new) | push, schedule, dispatch | new, env added | runs the `--live` half (skip-if-unset kept as before); no npm install (imports are node built-ins only) |
| bom-check.yml | `route` | push | gated + env added | reads WEB_RUNNER_READ_TOKEN |
| bom-check.yml | `route-pr` (new) | pull_request | new, no env | writes `target=hosted`, `runner=ubuntu-latest`: PRs always run GitHub-hosted |
| bom-check.yml | `bom-check-routed`, `bom-check` | all | `needs: [route, route-pr]`, outputs `route || route-pr` | `bom-check-routed` gained `!cancelled() &&`; its trust condition is unchanged |

No other job in these 4 files reads a Tier A secret. `contract-check` / `live-db-gate` read only VITE_* (Tier B) and `sitemap-submit` also reads CI_BYPASS_HEADER (Tier B), so they get no new env.

## What to check on the first main run
- sitemap-submit: the job starts, so the env accepted `refs/heads/main`, and the submit step is green.
- bom-check (push): `route` runs with the env and `route-pr` is skipped. `bom-check` still gets a `target`, so self-hosted routing works when the side machine is online.
- db-contract-check (push and the 06:00 schedule): `p3-live` runs and prints SKIP while P3_RULES_DB_URL is unset.
- types-drift: the next 06:17 UTC schedule run is green, or red only on real drift.

## Known gaps
- `p3-live` has no "Announce failure" step. Before this change a scheduled `--live` failure was announced by contract-check's notifier. Today the secret is unset, so the step always skips. Add a notifier before the owner sets P3_RULES_DB_URL.
- actionlint was not run locally because the binary download was refused in the sandbox. The CI workflow-lint job is the proof.
- Trusted jobs on main are proven only after merge.
