# Brief: CI: Playwright chromium install without apt in prod-smoke and synthetic SSR monitor (P395)
Brief-version: 2
Branch: claude/p395-playwright-no-apt
Lane: normal, Sonnet. Repo 123constante/bachata-website. One PR.
Size: 3 files, about 80 lines

## Goal
The live checks (Prod Smoke, Synthetic SSR Monitor) must not go red because apt is flaky on the runner. Install chromium with no apt call in the normal path; use apt only as a retried fallback when the browser really cannot start.

## Background (facts, already checked by the orchestrator)
- On 2026-12-10, 15:52 to 17:50 UTC, every Prod Smoke run failed in step "Install Playwright chromium" (`npx playwright install --with-deps chromium`, exit 100, apt "Unable to locate package fonts-unifont / xfonts-cyrillic / fonts-freefont-ttf"). `ubuntu-latest` is now ubuntu-26.04. Runs at 18:02 and 18:07 UTC were green again: the failure is intermittent.
- In green run 48612355828 the apt step added ONLY font packages and dbus-broker. Every shared library chromium needs is already on the runner image. So the apt call is not needed for the browser to start.
- `e2e-smoke.yml` and `phone-qa.yml` solved the same problem with the Playwright container image. Do NOT use the container here: a failed image pull runs no steps, so the "Announce failure" step of these live-check workflows would stay silent, and the image tag must be kept equal to the lock version.
- `@playwright/test` in package-lock.json is 1.65.2.

## What main lacks
- the three live-check Playwright install steps run apt (--with-deps) on every run; there is no apt-free install script with a launch probe -- grep: install-playwright-chromium

## Files
- .github/workflows/prod-smoke.yml
- .github/workflows/synthetic-ssr-monitor.yml
- scripts/ci/install-playwright-chromium.sh (new)

## What to build
1. New `scripts/ci/install-playwright-chromium.sh` (bash, LF line endings, git mode 100755 like the existing bom-check.sh in the same folder; `#!/usr/bin/env bash`, `set -euo pipefail`; a short header comment saying why it exists and naming P395). Steps, in this order:
   a. `npx playwright install chromium` (NO `--with-deps`). A failure here exits non-zero (a browser download failure is a real failure).
   b. Launch probe: one small Node command that imports `chromium` from `@playwright/test`, runs `chromium.launch()`, `newPage()`, `page.setContent('<p>ok</p>')`, reads the text back, closes the browser, and exits non-zero on any error. Use the same default headless launch the smoke scripts use. Prove the command really runs in this repo on Node 22 (check `"type"` in package.json; pick `require` or `import` to match).
   c. Probe passes: print exactly one line `PLAYWRIGHT-INSTALL: path=no-apt` and exit 0.
   d. Probe fails: print the probe error, then run `npx playwright install-deps chromium` up to 3 tries, with `sleep 30` between failed tries. Then run the probe again. Passes: print `PLAYWRIGHT-INSTALL: path=apt-fallback (tries=<n>)` and exit 0. Still failing (or all 3 tries failed): print `PLAYWRIGHT-INSTALL: FAILED` and exit 1.
   e. Test hook: when env `PW_INSTALL_FORCE_FALLBACK=1` is set, treat the FIRST probe as failed (so the fallback path can be proven on demand). Name it in the header comment. No workflow sets it.
2. In `.github/workflows/prod-smoke.yml` (the step "Install Playwright chromium", about line 93) and in `.github/workflows/synthetic-ssr-monitor.yml` (the same step in BOTH jobs, about lines 92 and 222): replace `run: npx playwright install --with-deps chromium` with `run: bash scripts/ci/install-playwright-chromium.sh`. Keep the step name. Add a two-line comment above each step: no apt in the normal path, why (P395, intermittent apt failure on the runner), and that the script prints which path ran. Change nothing else in these files.
3. Prove the script in your sandbox, both paths: run it once plain, and once with `PW_INSTALL_FORCE_FALLBACK=1`. Paste the `PLAYWRIGHT-INSTALL:` line of each run into the PR body. If the fallback run cannot use apt in your sandbox, say so plainly under "NOT verified" and paste the output you did get.
4. Run every check that applies and put the per-job table in the PR body: read the workflow-lint and bom-check workflows and the check-script-conventions step of the db-contract-check workflow, and run each of their steps locally, including at least: these scripts in the scripts folder: lint-workflow-notification.mjs (with --self-test and without), check-no-preview-prefixes.mjs (with --self-test and without), check-workflow-artifact-policy.mjs, lint-workflow-masking.mjs, check-script-conventions.mjs, and the bom-check.sh in the ci subfolder. A red one caused by your change: fix it inside the three files. A red one that is also red on origin/main: report it, do not fix it.

## Rules for this job
- Read this brief with `git fetch origin brief/p395-playwright-no-apt` then `git show FETCH_HEAD:docs/briefs/p395-playwright-no-apt.md`. Never call `gh api`.
- Push the branch early (first commit as soon as the script exists), then push again as you go.
- Workflow files must stay LF or CRLF exactly as they are on main, and must have no BOM.
- Leave `live-qa.yml`, `e2e-public-on-preview.yml` and `preview-shots.yml` alone, although they have the same line.

## Do NOT touch
EventCalendar.tsx, calendar/CalendarGrid.tsx, calendar/CalendarListView.tsx, calendar/DayDetailModal.tsx, calendar/calendarUtils.ts, useCalendarEvents.tsx (density-exempt calendar files), src/components/ui/dialog.tsx, supabase/**, migrations, .env*, every workflow except the two listed under Files, every script except the one new file listed under Files, any file not listed under Files.

## Done when
One push; PR body has "## Verified on real data" (- Shapes surveyed: none, CI-only change / - Checks run: / - NOT verified:); no "## Phone QA" section (no screen changes); every CI job step that applies has been run and the per-job table is in the PR body; last commit subject ends with the [worker-done ...] marker. Under "NOT verified" say: the `synthetic-preview` job is skipped on `claude/*` PRs, and the Prod Smoke and Synthetic SSR production jobs do not run on a PR; the orchestrator proves them with `gh workflow run ... --ref claude/p395-playwright-no-apt` before merge.
