# Brief: Cloudflare stage C: deploy workflow for the Worker
Brief-version: 2
Branch: claude/cf-deploy
Lane: careful, Opus. Repo 123constante/bachata-website. One PR.
Size: 8 files, 600 lines
Design: none (db/docs/ci)

## Goal
Production deploys of the Cloudflare Worker from GitHub Actions, next to (not replacing) the Vercel deploy, so the site can be moved by adding a Worker Route. No visible change. Vercel stays the live origin until the switch.

## What main lacks
- No GitHub workflow builds with CF_WORKERS=1 and runs wrangler deploy -- grep: CLOUDFLARE_DEPLOY_TOKEN
- No script splits the pulled production env into build values and Worker runtime values -- grep: cf-deploy-env
- No reviewed file records which bot rules Cloudflare must apply in place of vercel-firewall.json -- grep: cloudflare-firewall

## Files
- .github/workflows/post-merge-prod-alarm.yml
- scripts/prove-entry-point-dispatch.mjs
- docs/handover/cf-website.md
- knip.json
- .github/workflows/deploy-cloudflare.yml (new)
- scripts/cf-deploy-env.mjs (new)
- tests/cfDeploy.test.ts (new)
- docs/ops/cloudflare-workers.md (new)

## What to build
1. `.github/workflows/deploy-cloudflare.yml`, name `Deploy Cloudflare`. Model it on `.github/workflows/deploy-production-trial.yml` (same `trusted` environment, pinned actions, main only, concurrency group of its own, skip when main has moved on).
   - Triggers: push to main and workflow_dispatch. A push deploys only when repo variable `CF_DEPLOY_ENABLED` is `true` (otherwise the job is skipped); a manual run always deploys.
   - Env comes from Vercel while Vercel exists: install `vercel@64.7.0`, `vercel pull --yes --environment=production` (secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`), so flags stay in one place and `flip-flag.mjs` keeps working.
   - Build: `CF_WORKERS=1` with the pulled values in the environment, `VERCEL_ENV=production`, `VERCEL_DEPLOYMENT_ID=cf-${sha}-${run_id}-${run_attempt}`, `VERCEL_GIT_COMMIT_SHA=${sha}`, and whatever else the production Vercel build sets that the code reads (grep `VERCEL_` and `package.json` build script; run the same build steps `npm run build` runs, so nothing Vercel builds is missing). NODE_OPTIONS=--max-old-space-size=6144.
   - Then `node scripts/cf-carry-assets.mjs --from https://www.bachatacalendar.co.uk`, then `wrangler deploy` (project-installed wrangler). Deploy token: secret `CLOUDFLARE_DEPLOY_TOKEN` (NOT the purge-only `CLOUDFLARE_API_TOKEN`); account id from repo variable `CLOUDFLARE_ACCOUNT_ID`. Either missing = `::notice::` and skip the deploy steps (green).
   - `--var CF_VERCEL_ORIGIN:1` only when repo variable `CF_VERCEL_ORIGIN` is `1`. Never `CF_HOST_OVERRIDE`, never `global_fetch_strictly_public`.
   - Runtime values go up with the same deploy (no version that runs without them). Check current wrangler docs (Context7) for `--secrets-file` or the equivalent in the installed version, and whether secrets not named in that run are kept.
   - After a deploy with `CF_VERCEL_ORIGIN=1`: dispatch `prod-smoke.yml` and `cloudflare-purge-on-deploy.yml` the way the trial workflow does (read that workflow's input validation first; if it cannot accept a Workers deploy, say so in the doc and pass what it accepts). Without the var: smoke the workers.dev URL only (status 200 on `/terms`, and one `public/` file answers with `X-Frame-Options`).
2. `scripts/cf-deploy-env.mjs`: reads the pulled `.vercel/.env.production.local`, writes (a) the build environment and (b) a runtime secrets file holding only the names server code reads at run time (`process.env.*` in app/, workers/, api/, src/lib server paths, middleware: find the full list by grep, do not copy one from this brief). `SUPABASE_SERVICE_ROLE_KEY` and `IO_HEALTH_SECRET` may come from GitHub secrets of the same name when the pull leaves them empty. Public repo: NEVER print a value; print names only. Print a `MISSING:` list of required runtime names that are empty (sensitive Vercel values cannot be pulled); missing `SUPABASE_URL` or `SUPABASE_ANON_KEY` = exit 1; with `CF_VERCEL_ORIGIN=1`, missing `REVALIDATE_SECRET` = exit 1 too. An empty value must never overwrite a secret already on the Worker.
3. `tests/cfDeploy.test.ts`: the split (quoted/multiline values, empties omitted, no value ever in stdout), the exit codes, and workflow-text assertions (main only, trusted environment, carry script runs before deploy, no CF_HOST_OVERRIDE). Add the new test where CI runs it and any entry-point / knip registration the guards require.
4. `.github/workflows/post-merge-prod-alarm.yml`: also react to a red `Deploy Cloudflare` run (skipped/green runs must not trip it). Read the whole file first: its brake must not roll back Vercel for a Worker failure that no visitor sees (no `CF_VERCEL_ORIGIN`); if it would, raise an issue only.
5. `docs/ops/cloudflare-workers.md`: the variables and secrets above with who sets each; the runtime name list; whether `wrangler deploy` with no `routes` in `wrangler.jsonc` leaves dashboard-made Worker Routes alone (check docs); whether Workers Cache survives a new version and if a purge is needed after deploy; route pattern must not cover `media.bachatacalendar.co.uk`; rollback = remove the route. Add a section headed `cloudflare-firewall`: from `vercel-firewall.json`, only the `ai_bots` deny is enforcing (the rest log); list the exact Cloudflare dashboard setting that blocks AI training crawlers while still allowing the named search/user bots in its bypass rule (check Cloudflare docs; say plainly if it cannot be matched). Update `docs/handover/cf-website.md` status.
6. Run `check-script-conventions.mjs`, the workflow lint and every other guard that applies.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, vercel.json, wrangler.jsonc routes, any workflow or script not listed under Files, .env*. If a guard forces one extra registration file, add it and name it in the PR body. Never run a real `wrangler deploy` or `vercel` command yourself.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: / - Checks run: / - NOT verified:) and "## Phone QA" (- Sizes checked: / - Walked: / - Not verified:); tests green; every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Docs-only or tests-only PR: delete the Phone QA section.
