# Brief: fix the two review blockers on PR #3531 (Cloudflare stage C)
Brief-version: 2
Branch: claude/cf-deploy
Lane: careful, Opus. Repo 123constante/bachata-website. Existing PR #3531, do not open another.
Size: 5 files, 200 lines
Design: none (db/docs/ci)

## Goal
The deploy workflow must never upload or bake a placeholder as a real value, and must read the env file exactly as the pinned Vercel CLI writes it. No visible change.

## What main lacks
- No handling of the `[SENSITIVE]` placeholder -- grep: SENSITIVE_PLACEHOLDER
- No parser test with the CLI's real output shape -- grep: vercel@64.7.0 in tests/cfDeploy.test.ts

## Files
- scripts/cf-deploy-env.mjs
- tests/cfDeploy.test.ts
- .github/workflows/deploy-cloudflare.yml
- docs/ops/cloudflare-workers.md
- docs/handover/cf-website.md

## What to build
Read the review first: `git show origin/claude/review-3531-r1:docs/review/3531-r1.md`. Both blockers were confirmed against the `vercel@64.7.0` source.

1. B1. `vercel pull` writes `NAME="[SENSITIVE]"` for sensitive values, not an empty string. Treat exactly `[SENSITIVE]` as empty before the GitHub fallback and the required checks, in both outputs. Print the NAMES that were placeholders. A `VITE_*` value that is a placeholder and not supplied another way = exit 1. Correct every comment and doc line that says sensitive values come back empty.
2. B2. The CLI writes `` `${key}="${escapeValue(value)}"` `` and escapeValue replaces only newline and CR. Quotes and backslashes are raw. For double-quoted values take everything up to the last quote on the line and expand only `\n` and `\r`. Replace the invented `\"` test format with the CLI's real shape (include a JSON value and a backslash value).
3. Non-blockers, docs only except the first: print the names of all pulled values that are empty; rollback text also unsets `CF_VERCEL_ORIGIN`; runbook states the switch order (add route, set variable, dispatch at once).

Run the new tests against the unfixed script first and record that they fail.

## Do NOT touch
Anything not listed under Files. vercel.json, wrangler.jsonc routes, supabase/**, .env*. Never run a real `wrangler deploy` or `vercel pull`.

## Done when
One push to claude/cf-deploy; PR body's "## Verified on real data" block updated; tests green; every CI job step that applies has been run; last commit subject ends with the [worker-done ...] marker.
