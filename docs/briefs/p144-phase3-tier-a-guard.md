# P144 Phase 3: guard that every Tier A secret reader runs in environment `trusted`

## Why
P144 (plan: P144-env-secrets-plan.md, design item 5): Tier A secrets move to GitHub environment `trusted` (main-only).
Phase 2 (W1-W7, all merged 2026-11-30) put every Website Tier A reader job on `environment: {name: trusted, deployment: false}`.
Before Phase 4 deletes the repo-level copies, a guard must make a future workflow job that reads a Tier A secret WITHOUT that
environment fail CI (it would silently get an empty secret after Phase 4). Website repo only (admin follows later).

## Files (max 4)
1. `.github/automation/secrets-register.json`: add a top-level `"tier_a"` array (sorted) with these names, and a top-level
   `"tier_a_doc"` string: "P144: read only by jobs with environment trusted (main-only). Plan P144-env-secrets-plan.md."
   ADMIN_READ_TOKEN, ANTHROPIC_API_KEY, API_WORKER_KEY, AUTOMERGE_TOKEN, BOT_PR_TOKEN, CI_BUDGET_GITHUB_TOKEN,
   CLOUDFLARE_API_TOKEN, E2E_SUPABASE_TEST_PASSWORD, GH_BOT_TOKEN, GSC_SERVICE_ACCOUNT_KEY, IO_HEALTH_SECRET,
   P3_RULES_DB_URL, REVIEW_BOT_TOKEN, SENTRY_AUTH_TOKEN, SENTRY_READ_TOKEN, SENTRY_UPLOAD_TOKEN, SENTRY_WRITE_TOKEN,
   SUPABASE_ACCESS_TOKEN, SUPABASE_DB_PASSWORD, SUPABASE_SERVICE_ROLE_KEY, TYPES_BOT_TOKEN, VERCEL_DEPLOY_HOOK_URL,
   VERCEL_TOKEN, WEB_RUNNER_READ_TOKEN.
   Tier B (NOT in the list, stay repo-level): VITE_SUPABASE_*, VERCEL_ORG_ID, VERCEL_PROJECT_ID,
   VERCEL_AUTOMATION_BYPASS_SECRET, CI_BYPASS_HEADER, E2E_SUPABASE_TEST_EMAIL.
2. `scripts/check-secrets-register.mjs`: new rule (g), same style as rules (a)-(f) (read the file header and
   docs/ci-guard-notes.md "six rules" for check-script-conventions BEFORE writing):
   for every workflow job that reads a `tier_a` secret (reuse `collectSecrets` on the job, incl. step `env`, `with`, job `env`,
   and reusable-workflow `secrets:`), the job's `environment` must be `trusted` (string form `environment: trusted` or object
   form `name: trusted`). Object form must also have `deployment: false` (without it GitHub creates deployment records and
   fires deployment_status workflows). Violation text: `(g) <SECRET>: <workflow> job <job> reads a Tier A secret without
   environment trusted (deployment: false)`. Workflow-level `env:` reading a Tier A secret counts against every job.
   A missing or empty `tier_a` array = exit 2 (could not measure), never a silent pass. Update the header comment's rule list.
   Run it on main's workflows FIRST: expected zero (g) violations after W1-W7. If any appear, do NOT add an allowlist:
   list them in the PR body under "Open readers" and stop before merge-ready (the window that dispatched you decides).
3. The existing self-test / unit test for this checker (find it: `grep -rl check-secrets-register tests scripts`): add cases
   (string form ok; object form ok; object form without deployment:false = violation; no environment = violation;
   environment `production` = violation; Tier B reader without env = ok; workflow-level env = violation; empty tier_a = exit 2).
4. `docs/automation-foundations.md` (secrets-register section) or docs/ci-guard-notes.md: one short paragraph on rule (g).

## Rules
- Do not weaken rules (a)-(f). No secret/env/settings changes. Keep all comments.
- `npm run lint` link that runs this checker and the db-contract / workflow-lint jobs must be green.
- PR body: what (g) checks, test table, the measured result on main (count of Tier A reader jobs, all on trusted),
  "P144 Phase 3". Fill every TO FILL line (Verified on real data: measured on main's real workflows; Phone QA: n/a).
Size: 4 files, 200 lines (estimate).

## Done when
PR open, CI green, body complete, no TO FILL left, zero (g) violations on main (or listed and stopped).
